import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Plugin => ({
  // Media go to Cloudflare R2 (S3-compatible) when it is configured. Without it
  // Strapi falls back to the local disk, which on Railway is wiped on every
  // redeploy — only acceptable for local development.
  ...(env('R2_BUCKET') && {
    upload: {
      config: {
        provider: 'aws-s3',
        providerOptions: {
          // Public URL of the bucket (r2.dev subdomain or custom domain).
          baseUrl: env('R2_PUBLIC_URL'),
          // Key prefix, so the bucket can be shared with other projects.
          rootPath: env('R2_ROOT_PATH', 'daguet-antique'),
          s3Options: {
            region: 'auto',
            endpoint: `https://${env('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
            credentials: {
              accessKeyId: env('R2_ACCESS_KEY_ID'),
              secretAccessKey: env('R2_SECRET_ACCESS_KEY'),
            },
            params: {
              Bucket: env('R2_BUCKET'),
              // R2 does not support ACLs: the key must be present (even
              // undefined) so the provider does not send "public-read".
              ACL: undefined,
              // File names contain a content hash, so they never change.
              CacheControl: 'public, max-age=31536000, immutable',
            },
          },
        },
      },
    },
  }),
});

export default config;
