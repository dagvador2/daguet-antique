interface MapEmbedProps {
  /** Either a Google Maps embed URL or the full `<iframe>` snippet Google gives. */
  embedUrl: string;
}

// Accepts what editors paste in Strapi: the bare embed URL or the whole
// "Embed a map" <iframe> code. Only Google Maps embed URLs are rendered.
function extractEmbedUrl(value: string): string | null {
  const raw = value.includes("<iframe")
    ? value.match(/src=["']([^"']+)["']/i)?.[1] ?? ""
    : value.trim();
  const url = raw.replace(/&amp;/g, "&").replace(/&#39;/g, "'");
  return /^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed/i.test(url) ? url : null;
}

export function MapEmbed({ embedUrl }: MapEmbedProps) {
  const src = extractEmbedUrl(embedUrl ?? "");
  if (!src) return null;

  return (
    <div className="w-full aspect-[4/3] md:aspect-[16/9]">
      <iframe
        src={src}
        width="100%"
        height="100%"
        style={{ border: 0 }}
        allowFullScreen
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        title="Localisation de l'atelier"
      />
    </div>
  );
}
