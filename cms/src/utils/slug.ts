import type { Core } from '@strapi/strapi';

// Same rule as the frontend (frontend/src/lib/strapi.ts): lowercase ASCII,
// words joined by dashes; the oldest entry keeps the plain slug and later
// duplicates get "-2", "-3"...
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

type SluggedUid = 'api::piece.piece' | 'api::article.article';

/**
 * Fills the slug of a document (draft and published rows) when it is empty.
 * Writes through Knex on purpose: it does not fire lifecycle hooks, so it
 * cannot re-trigger the DeepL translation.
 */
export async function ensureSlug(
  strapi: Core.Strapi,
  uid: SluggedUid,
  documentId: string
): Promise<void> {
  const table = strapi.db.metadata.get(uid).tableName;
  const knex = strapi.db.connection;

  const rows: { id: number; title: string | null; slug: string | null }[] =
    await knex(table)
      .where({ document_id: documentId })
      .select('id', 'title', 'slug')
      .orderBy('id', 'asc');
  if (rows.length === 0 || rows.every((r) => r.slug)) return;

  let slug = rows.find((r) => r.slug)?.slug;
  if (!slug) {
    const base = slugify(rows[0].title ?? '') || documentId;
    slug = base;
    let n = 2;
    while (
      await knex(table)
        .where({ slug })
        .whereNot({ document_id: documentId })
        .first('id')
    ) {
      slug = `${base}-${n++}`;
    }
  }

  await knex(table)
    .where({ document_id: documentId })
    .where((qb) => qb.whereNull('slug').orWhere('slug', ''))
    .update({ slug });
}

/** Gives every existing entry without a slug one, oldest first. */
export async function backfillSlugs(
  strapi: Core.Strapi,
  uid: SluggedUid
): Promise<void> {
  const table = strapi.db.metadata.get(uid).tableName;
  const rows: { document_id: string }[] = await strapi.db
    .connection(table)
    .where((qb) => qb.whereNull('slug').orWhere('slug', ''))
    .select('document_id')
    .min('id as first_id')
    .groupBy('document_id')
    .orderBy('first_id', 'asc');

  for (const { document_id } of rows) {
    await ensureSlug(strapi, uid, document_id);
  }
  if (rows.length > 0) {
    strapi.log.info(`[slug] Backfilled ${rows.length} slug(s) for ${uid}`);
  }
}
