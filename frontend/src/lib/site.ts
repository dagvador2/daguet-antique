// Public site configuration shared by SEO helpers (canonical URLs, sitemap, JSON-LD).

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://daguetantiques.com"
).replace(/\/$/, "");

export const SITE_NAME = "Daguet Antique";

export const INSTAGRAM_HANDLE = "daguet_antiques";
export const INSTAGRAM_URL = `https://instagram.com/${INSTAGRAM_HANDLE}`;

// Workshop location (Arcey, Doubs) — taken from the Google Maps embed in Strapi.
export const BUSINESS_GEO = { latitude: 47.5207, longitude: 6.652 };

// "06 07 16 59 04" -> "+33607165904" for tel: links and schema.org.
export function toE164(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("0")) return `+33${digits.slice(1)}`;
  return digits;
}
