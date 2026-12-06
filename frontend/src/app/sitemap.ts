import type { MetadataRoute } from "next";
import { getPieces, getArticles } from "@/lib/strapi";
import { getPath } from "@/lib/routes";
import { SITE_URL } from "@/lib/site";

// Regenerated with the rest of the site when Strapi content changes (the
// fetches share the "strapi" cache tag), with a daily fallback.
export const revalidate = 86400;

type ChangeFrequency = MetadataRoute.Sitemap[number]["changeFrequency"];

// One entry per language, each listing both variants as hreflang alternates.
function bilingual(
  route: string,
  slug: string | undefined,
  lastModified: Date | undefined,
  changeFrequency: ChangeFrequency,
  priority: number
): MetadataRoute.Sitemap {
  const fr = `${SITE_URL}${getPath("fr", route, slug) || "/"}`;
  const en = `${SITE_URL}${getPath("en", route, slug)}`;
  const alternates = { languages: { fr, en } };
  return [
    { url: fr, lastModified, changeFrequency, priority, alternates },
    { url: en, lastModified, changeFrequency, priority: priority * 0.9, alternates },
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [pieces, articles] = await Promise.all([getPieces(), getArticles()]);

  const latest = [...pieces, ...articles]
    .map((e) => new Date(e.updatedAt ?? e.publishedAt))
    .sort((a, b) => b.getTime() - a.getTime())[0];

  return [
    ...bilingual("home", undefined, latest, "weekly", 1),
    ...bilingual("antiquites", undefined, latest, "weekly", 0.9),
    ...bilingual("travaux", undefined, latest, "weekly", 0.9),
    ...bilingual("journal", undefined, latest, "weekly", 0.8),
    ...bilingual("about", undefined, undefined, "monthly", 0.7),
    ...bilingual("contact", undefined, undefined, "monthly", 0.6),
    ...bilingual("legal", undefined, undefined, "yearly", 0.2),
    ...pieces.flatMap((piece) =>
      bilingual(
        piece.category === "antiquite" ? "antiquites" : "travaux",
        piece.slug,
        new Date(piece.updatedAt ?? piece.publishedAt),
        "monthly",
        0.8
      )
    ),
    ...articles.flatMap((article) =>
      bilingual(
        "journal",
        article.slug,
        new Date(article.updatedAt ?? article.publishedAt),
        "monthly",
        0.7
      )
    ),
  ];
}
