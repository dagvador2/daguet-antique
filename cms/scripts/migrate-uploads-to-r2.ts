/**
 * One-off migration, step 1/2: copy every file of a local uploads folder (the
 * backup taken from Railway's disk) to Cloudflare R2, under the same key the
 * aws-s3 upload provider uses: `<R2_ROOT_PATH>/<hash><ext>`.
 *
 * Step 2 rewrites the `files` table so Strapi serves those URLs; it runs inside
 * the Railway Postgres container (the database has no public URL), see
 * scripts/point-files-to-r2.sql.
 *
 * Usage (dry run by default):
 *   set -a; . ./.env.r2; set +a
 *   UPLOADS_DIR=../backups/extract/uploads npx tsx scripts/migrate-uploads-to-r2.ts [--apply]
 *
 * Files already present in the bucket with the same size are skipped, so it
 * can be re-run safely.
 */
import fs from 'fs';
import path from 'path';
import {
  S3Client,
  PutObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';

const APPLY = process.argv.includes('--apply');
const UPLOADS_DIR = path.resolve(process.env.UPLOADS_DIR ?? 'public/uploads');
const ROOT_PATH = (process.env.R2_ROOT_PATH ?? 'daguet-antique').replace(/\/+$/, '');
const BUCKET = process.env.R2_BUCKET ?? '';

const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.heic': 'image/heic',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
};

const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
  },
});

async function existsWithSize(key: string, size: number): Promise<boolean> {
  try {
    const head = await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
    return head.ContentLength === size;
  } catch {
    return false;
  }
}

async function main() {
  const missingEnv = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET'].filter(
    (k) => !process.env[k]
  );
  if (missingEnv.length > 0) throw new Error(`Missing env: ${missingEnv.join(', ')}`);

  await s3.send(new HeadBucketCommand({ Bucket: BUCKET }));
  console.log(`R2 bucket "${BUCKET}" reachable.`);

  const files = fs
    .readdirSync(UPLOADS_DIR)
    .filter((f) => !f.startsWith('.') && fs.statSync(path.join(UPLOADS_DIR, f)).isFile());
  console.log(`${APPLY ? 'APPLY' : 'DRY RUN'} — ${files.length} file(s) in ${UPLOADS_DIR} → ${BUCKET}/${ROOT_PATH}/`);

  let uploaded = 0;
  let skipped = 0;
  for (const name of files) {
    const filePath = path.join(UPLOADS_DIR, name);
    const size = fs.statSync(filePath).size;
    const key = `${ROOT_PATH ? `${ROOT_PATH}/` : ''}${name}`;

    if (await existsWithSize(key, size)) {
      skipped += 1;
      continue;
    }
    if (!APPLY) {
      uploaded += 1;
      continue;
    }
    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        Body: fs.readFileSync(filePath),
        ContentType: MIME[path.extname(name).toLowerCase()] ?? 'application/octet-stream',
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );
    uploaded += 1;
    if (uploaded % 50 === 0) console.log(`  ${uploaded} uploaded…`);
  }

  console.log(
    APPLY
      ? `Done: ${uploaded} uploaded, ${skipped} already in the bucket.`
      : `Dry run: ${uploaded} to upload, ${skipped} already in the bucket. Re-run with --apply.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
