import type {
  Piece,
  Subcategory,
  Homepage,
  AboutPage,
  ContactPage,
  SiteSettings,
  StrapiMedia,
  Article,
} from "./types";
import {
  mockPieces,
  mockSubcategories,
  mockHomepage,
  mockAboutPage,
  mockContactPage,
  mockSiteSettings,
  mockArticles,
} from "./mock-data";

const STRAPI_URL = process.env.NEXT_PUBLIC_STRAPI_URL;
const STRAPI_TOKEN = process.env.STRAPI_API_TOKEN;

const USE_MOCK = !STRAPI_TOKEN;

// All Strapi responses share one cache tag. The Strapi webhook calls
// /api/revalidate, which expires this tag, so content changes show up
// immediately. The time-based revalidation is only a daily safety net: it keeps
// the site from polling Strapi (and waking it up on Railway) every minute.
export const STRAPI_CACHE_TAG = "strapi";
const REVALIDATE_SECONDS = 60 * 60 * 24;

// Strapi's REST maxLimit (cms/config/api.ts).
const PAGE_SIZE = 100;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Fetch a Strapi REST endpoint.
 *
 * Returns null when the resource does not exist (404). Network and server
 * errors are thrown on purpose: during a background revalidation Next.js then
 * keeps serving the last good page instead of caching an empty catalogue for
 * a whole day (e.g. while Strapi is waking up on Railway).
 */
async function fetchStrapi<T>(
  path: string,
  params?: Record<string, string>
): Promise<T | null> {
  const url = new URL(`/api${path}`, STRAPI_URL);
  if (params) {
    Object.entries(params).forEach(([key, value]) =>
      url.searchParams.set(key, value)
    );
  }

  const res = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${STRAPI_TOKEN}`,
    },
    next: { revalidate: REVALIDATE_SECONDS, tags: [STRAPI_CACHE_TAG] },
  });

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Strapi ${path} responded ${res.status}`);
  }
  return res.json();
}

interface StrapiPagination {
  page: number;
  pageCount: number;
}

/** Fetch every entry of a collection, following Strapi pagination. */
async function fetchCollection(
  path: string,
  params: Record<string, string>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<any[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const all: any[] = [];
  let page = 1;
  let pageCount = 1;
  do {
    const data = await fetchStrapi<{
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      data: any[];
      meta?: { pagination?: StrapiPagination };
    }>(path, {
      ...params,
      "pagination[page]": String(page),
      "pagination[pageSize]": String(PAGE_SIZE),
    });
    all.push(...(data?.data ?? []));
    pageCount = data?.meta?.pagination?.pageCount ?? 1;
    page += 1;
  } while (page <= pageCount);
  return all;
}

/**
 * Give every entry a unique slug. Strapi slugs can be empty (they are then
 * generated from the title), and two pieces can share a title. Entries are
 * processed by ascending id so the oldest one keeps the plain slug — the same
 * rule the CMS uses when it backfills missing slugs.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function assignSlugs(entries: any[]): Map<number, string> {
  const slugs = new Map<number, string>();
  const used = new Set<string>();
  // Real slugs from Strapi win.
  for (const e of entries) {
    if (e.slug) {
      slugs.set(e.id, e.slug);
      used.add(e.slug);
    }
  }
  const missing = entries
    .filter((e) => !e.slug)
    .sort((a, b) => a.id - b.id);
  for (const e of missing) {
    const base = slugify(e.title ?? "") || String(e.id);
    let candidate = base;
    let n = 2;
    while (used.has(candidate)) candidate = `${base}-${n++}`;
    used.add(candidate);
    slugs.set(e.id, candidate);
  }
  return slugs;
}

// Convert Strapi v5 blocks JSON to HTML string
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function blocksToHtml(blocks: any): string {
  if (!blocks) return "";
  if (typeof blocks === "string") return blocks;
  if (!Array.isArray(blocks)) return "";

  return blocks
    .map((block) => {
      if (block.type === "paragraph") {
        const text = block.children
          ?.map((child: { text?: string; bold?: boolean; italic?: boolean }) => {
            let t = child.text ?? "";
            if (child.bold) t = `<strong>${t}</strong>`;
            if (child.italic) t = `<em>${t}</em>`;
            return t;
          })
          .join("");
        return `<p>${text}</p>`;
      }
      if (block.type === "heading") {
        const level = block.level ?? 2;
        const text = block.children?.map((c: { text?: string }) => c.text ?? "").join("");
        return `<h${level}>${text}</h${level}>`;
      }
      if (block.type === "list") {
        const tag = block.format === "ordered" ? "ol" : "ul";
        const items = block.children
          ?.map((item: { children?: { text?: string }[] }) => {
            const text = item.children?.map((c) => c.text ?? "").join("");
            return `<li>${text}</li>`;
          })
          .join("");
        return `<${tag}>${items}</${tag}>`;
      }
      return "";
    })
    .join("");
}

// Generate a slug from a title
function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// Map a raw Strapi piece to our domain Piece type
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapPiece(raw: any, locale: string, slug: string): Piece {
  const useEn = locale === "en";
  return {
    id: raw.id,
    title: (useEn && raw.title_en) || raw.title,
    slug,
    description: blocksToHtml(
      (useEn && raw.description_en) || raw.description
    ),
    photos: (raw.photos ?? []).map(mapMedia),
    category: raw.category,
    subcategory: raw.subcategory
      ? {
          id: raw.subcategory.id,
          name: (useEn && raw.subcategory.name_en) || raw.subcategory.name,
          slug: raw.subcategory.slug,
          category: raw.subcategory.category,
          order: raw.subcategory.order,
        }
      : null,
    period: (useEn && raw.period_en) || (raw.period ?? null),
    materials: (useEn && raw.materials_en) || (raw.materials ?? null),
    dimensions: raw.dimensions ?? null,
    provenance: raw.provenance ?? null,
    price: raw.price ?? null,
    showPrice: raw.show_price ?? false,
    status: raw.sale_status === "sold" ? "sold" : "available",
    workInProgress: raw.work_in_progress ?? false,
    featured: raw.featured ?? false,
    seoDescription:
      (useEn && raw.seo_description_en) || (raw.seo_description ?? null),
    publishedAt: raw.publishedAt,
    updatedAt: raw.updatedAt ?? raw.publishedAt,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapMedia(raw: any): StrapiMedia {
  return {
    id: raw.id,
    url: raw.url,
    alternativeText: raw.alternativeText ?? null,
    width: raw.width,
    height: raw.height,
    formats: raw.formats ?? null,
  };
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

/**
 * All published pieces, newest first. The whole catalogue is fetched in one
 * cached request and filtered in memory: it is small, every page shares the
 * same cache entry, and slugs stay unique across categories.
 */
async function getAllPieces(locale: string): Promise<Piece[]> {
  if (USE_MOCK) {
    return [...mockPieces].sort(
      (a, b) =>
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  }

  const raw = await fetchCollection("/pieces", {
    "populate[photos]": "true",
    "populate[subcategory]": "true",
    sort: "publishedAt:desc",
  });
  const slugs = assignSlugs(raw);
  return raw.map((r) => mapPiece(r, locale, slugs.get(r.id)!));
}

export async function getPieces(
  filters?: {
    category?: "antiquite" | "creation";
    subcategorySlug?: string;
  },
  locale: string = "fr"
): Promise<Piece[]> {
  let pieces = await getAllPieces(locale);
  if (filters?.category) {
    pieces = pieces.filter((p) => p.category === filters.category);
  }
  if (filters?.subcategorySlug) {
    pieces = pieces.filter(
      (p) => p.subcategory?.slug === filters.subcategorySlug
    );
  }
  return pieces;
}

export async function getPieceBySlug(
  slug: string,
  locale: string = "fr"
): Promise<Piece | null> {
  const pieces = await getAllPieces(locale);
  return pieces.find((p) => p.slug === slug) ?? null;
}

export async function getPiecesByCategory(
  category: "antiquite" | "creation",
  subcategorySlug?: string,
  locale: string = "fr"
): Promise<Piece[]> {
  return getPieces({ category, subcategorySlug }, locale);
}

export async function getFeaturedPieces(
  limit = 8,
  locale: string = "fr"
): Promise<Piece[]> {
  const pieces = await getAllPieces(locale);
  return pieces.filter((p) => p.featured).slice(0, limit);
}

// ---------------------------------------------------------------------------
// Subcategories
// ---------------------------------------------------------------------------

export async function getSubcategories(
  category?: "antiquite" | "creation"
): Promise<Subcategory[]> {
  if (USE_MOCK) {
    let subs = [...mockSubcategories];
    if (category) {
      subs = subs.filter((s) => s.category === category);
    }
    return subs.sort((a, b) => a.order - b.order);
  }

  const params: Record<string, string> = { "sort": "order:asc" };
  if (category) {
    params["filters[category][$eq]"] = category;
  }

  const data = await fetchStrapi<{ data: Subcategory[] }>(
    "/subcategories",
    params
  );
  return data?.data ?? [];
}

// ---------------------------------------------------------------------------
// Single types
// ---------------------------------------------------------------------------

export async function getHomepage(
  locale: string = "fr"
): Promise<Homepage> {
  if (USE_MOCK) return mockHomepage;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = await fetchStrapi<{ data: any }>("/homepage", {
    populate: "*",
  });
  const raw = data?.data;
  if (!raw) return mockHomepage;

  const useEn = locale === "en";
  return {
    heroImage: raw.hero_image ? mapMedia(raw.hero_image) : null,
    heroTitle: (useEn && raw.hero_title_en) || (raw.hero_title ?? "Daguet Antique"),
    heroSubtitle: (useEn && raw.hero_subtitle_en) || (raw.hero_subtitle ?? ""),
    introText: blocksToHtml((useEn && raw.intro_text_en) || raw.intro_text),
    introImage: raw.intro_image ? mapMedia(raw.intro_image) : null,
  };
}

export async function getAboutPage(
  locale: string = "fr"
): Promise<AboutPage> {
  if (USE_MOCK) return mockAboutPage;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = await fetchStrapi<{ data: any }>("/about-page", {
    populate: "*",
  });
  const raw = data?.data;
  if (!raw) return mockAboutPage;

  const useEn = locale === "en";
  return {
    title: (useEn && raw.title_en) || (raw.title ?? "\u00C0 propos"),
    portraitImage: raw.portrait_image ? mapMedia(raw.portrait_image) : null,
    biography: blocksToHtml((useEn && raw.biography_en) || raw.biography),
    atelierImages: (raw.atelier_images ?? []).map(mapMedia),
    atelierDescription: blocksToHtml(
      (useEn && raw.atelier_description_en) || raw.atelier_description
    ),
  };
}

export async function getContactPage(): Promise<ContactPage> {
  if (USE_MOCK) return mockContactPage;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = await fetchStrapi<{ data: any }>("/contact-page", {
    populate: "*",
  });
  const raw = data?.data;
  if (!raw) return mockContactPage;

  return {
    address: raw.address ?? "",
    phone: raw.phone ?? "",
    email: raw.email ?? "",
    googleMapsEmbed: raw.google_maps_embed ?? "",
    socialInstagram: raw.social_instagram || null,
    socialFacebook: raw.social_facebook || null,
  };
}

// ---------------------------------------------------------------------------
// Articles
// ---------------------------------------------------------------------------

function mapArticle(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  raw: any,
  locale: string,
  slug: string,
  piecesById: Map<number, Piece>
): Article {
  const useEn = locale === "en";
  return {
    id: raw.id,
    title: (useEn && raw.title_en) || raw.title,
    slug,
    excerpt: (useEn && raw.excerpt_en) || (raw.excerpt ?? ""),
    body: blocksToHtml((useEn && raw.body_en) || raw.body),
    coverImage: raw.cover_image ? mapMedia(raw.cover_image) : null,
    tags: raw.tags ?? [],
    category: raw.category ?? "expertise",
    language: raw.language ?? "fr",
    // Resolve related pieces from the catalogue so their slugs match.
    relatedPieces: (raw.related_pieces ?? [])
      .map((p: { id: number }) => piecesById.get(p.id))
      .filter((p: Piece | undefined): p is Piece => Boolean(p)),
    seoKeywords: raw.seo_keywords ?? null,
    seoDescription:
      (useEn && raw.seo_description_en) || (raw.seo_description ?? null),
    publishedAt: raw.publishedAt,
    updatedAt: raw.updatedAt ?? raw.publishedAt,
  };
}

/** All published articles, newest first (one cached request). */
async function getAllArticles(locale: string): Promise<Article[]> {
  if (USE_MOCK) {
    return [...mockArticles].sort(
      (a, b) =>
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  }

  const [raw, pieces] = await Promise.all([
    fetchCollection("/articles", {
      "populate[cover_image]": "true",
      "populate[related_pieces][fields][0]": "id",
      sort: "publishedAt:desc",
    }),
    getAllPieces(locale),
  ]);
  const piecesById = new Map(pieces.map((p) => [p.id, p]));
  const slugs = assignSlugs(raw);
  return raw.map((r) => mapArticle(r, locale, slugs.get(r.id)!, piecesById));
}

export async function getArticles(
  filters?: { category?: string },
  locale: string = "fr"
): Promise<Article[]> {
  const articles = await getAllArticles(locale);
  return filters?.category
    ? articles.filter((a) => a.category === filters.category)
    : articles;
}

export async function getArticleBySlug(
  slug: string,
  locale: string = "fr"
): Promise<Article | null> {
  const articles = await getAllArticles(locale);
  return articles.find((a) => a.slug === slug) ?? null;
}

export async function getArticlesByPiece(
  pieceId: number,
  locale: string = "fr"
): Promise<Article[]> {
  const articles = await getAllArticles(locale);
  return articles.filter((a) => a.relatedPieces.some((p) => p.id === pieceId));
}

// ---------------------------------------------------------------------------
// Single types
// ---------------------------------------------------------------------------

export async function getSiteSettings(
  locale: string = "fr"
): Promise<SiteSettings> {
  if (USE_MOCK) return mockSiteSettings;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = await fetchStrapi<{ data: any }>("/site-setting", {
    populate: "*",
  });
  const raw = data?.data;
  if (!raw) return mockSiteSettings;

  const useEn = locale === "en";
  return {
    siteName: raw.site_name ?? "Daguet Antique",
    logo: raw.logo ? mapMedia(raw.logo) : null,
    footerText: (useEn && raw.footer_text_en) || (raw.footer_text ?? ""),
  };
}
