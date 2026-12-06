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
 * beforeCreate / beforeUpdate hook: when the admin saves an entry with an
 * empty slug, compute one and put it in the data being written.
 *
 * Reads go through strapi.db.query, which joins Strapi's current transaction,
 * and the write is left to Strapi's own query. Never write (or even read)
 * through strapi.db.connection here: a second connection waits on the row
 * lock held by Strapi's transaction and deadlocks the save (that is what froze
 * the admin on 2026-12-06).
 */
export async function setSlugBeforeWrite(
  strapi: Core.Strapi,
  uid: SluggedUid,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  event: any
): Promise<void> {
  const data = event.params?.data;
  if (!data || data.slug) return;
  // Partial update that does not touch the slug: keep the stored one.
  if (event.action === 'beforeUpdate' && !('slug' in data)) return;

  const query = strapi.db.query(uid);

  let title: string | undefined = data.title;
  let documentId: string | undefined = data.documentId;
  const id = event.params?.where?.id;
  if ((!title || !documentId) && id !== undefined) {
    const row = await query.findOne({ where: { id }, select: ['title', 'documentId'] });
    title = title ?? row?.title;
    documentId = documentId ?? row?.documentId;
  }
  if (!title) return;

  // Another row of the same document (draft/published) may already have one.
  if (documentId) {
    const sibling = await query.findOne({
      where: { documentId, slug: { $notNull: true, $ne: '' } },
      select: ['slug'],
    });
    if (sibling?.slug) {
      data.slug = sibling.slug;
      return;
    }
  }

  const base = slugify(title) || 'item';
  let slug = base;
  let n = 2;
  while (
    await query.findOne({
      where: { slug, ...(documentId ? { documentId: { $ne: documentId } } : {}) },
      select: ['id'],
    })
  ) {
    slug = `${base}-${n++}`;
  }
  data.slug = slug;
}

/**
 * Fills the slug of a document (draft and published rows) when it is empty.
 * Writes through Knex directly, so it must only run OUTSIDE a Strapi
 * transaction (bootstrap backfill), never from a lifecycle hook.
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
