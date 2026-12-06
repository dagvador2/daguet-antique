import { SITE_URL } from "./site";
import type { Locale } from "./i18n";

const pathMap: Record<string, Record<Locale, string>> = {
  home: { fr: "", en: "" },
  antiquites: { fr: "/antiquites", en: "/antiques" },
  travaux: { fr: "/travaux", en: "/creations" },
  journal: { fr: "/journal", en: "/journal" },
  about: { fr: "/a-propos", en: "/about" },
  contact: { fr: "/contact", en: "/contact" },
  legal: { fr: "/mentions-legales", en: "/mentions-legales" },
};

export function getPath(
  locale: Locale,
  route: string,
  slug?: string
): string {
  const prefix = locale === "en" ? "/en" : "";
  const base = pathMap[route]?.[locale] ?? "";
  return `${prefix}${base}${slug ? `/${slug}` : ""}`;
}

export function getHomePath(locale: Locale): string {
  return locale === "en" ? "/en" : "/";
}

// Canonical + hreflang alternates for a page, as absolute URLs.
export function getAlternates(locale: Locale, route: string, slug?: string) {
  const fr = `${SITE_URL}${getPath("fr", route, slug) || "/"}`;
  const en = `${SITE_URL}${getPath("en", route, slug)}`;
  return {
    canonical: locale === "en" ? en : fr,
    languages: { fr, en, "x-default": fr },
  };
}
