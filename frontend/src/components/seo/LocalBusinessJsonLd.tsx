import { getContactPage } from "@/lib/strapi";
import {
  BUSINESS_GEO,
  INSTAGRAM_URL,
  SITE_NAME,
  SITE_URL,
  toE164,
} from "@/lib/site";

// Parses "3 rue des chênes 25750 Arcey" into street / postal code / city.
function parseFrenchAddress(address: string) {
  const match = address.match(/^(.*?)[,\s]+(\d{5})\s+(.+)$/);
  if (!match) return { streetAddress: address };
  return {
    streetAddress: match[1].trim(),
    postalCode: match[2],
    addressLocality: match[3].trim(),
  };
}

export async function LocalBusinessJsonLd() {
  const contact = await getContactPage();

  const data = {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "FurnitureStore"],
    name: SITE_NAME,
    description:
      "Ébéniste, designer et antiquaire. Mobilier ancien du XXe siècle et créations sur mesure.",
    url: SITE_URL,
    // Logo shown by Google (square, readable on white, at least 112x112).
    logo: `${SITE_URL}/logo-daguet-antique-square.png`,
    image: `${SITE_URL}/images/atelier/christophe-daguet-sculptures-bois.jpg`,
    ...(contact.phone && { telephone: toE164(contact.phone) }),
    ...(contact.email && { email: contact.email }),
    ...(contact.address && {
      address: {
        "@type": "PostalAddress",
        ...parseFrenchAddress(contact.address),
        addressCountry: "FR",
      },
    }),
    geo: { "@type": "GeoCoordinates", ...BUSINESS_GEO },
    sameAs: [INSTAGRAM_URL],
    areaServed: [
      { "@type": "Country", name: "France" },
      { "@type": "Country", name: "United States" },
      { "@type": "Country", name: "United Kingdom" },
    ],
    knowsLanguage: ["fr", "en"],
    priceRange: "€€-€€€€",
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
