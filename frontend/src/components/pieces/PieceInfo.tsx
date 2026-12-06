import type { Piece } from "@/lib/types";
import { formatPrice } from "@/lib/utils";
import { getPath } from "@/lib/routes";
import { SITE_URL } from "@/lib/site";
import type { Locale } from "@/lib/i18n";
import { PieceContactButton } from "./PieceContactButton";

interface PieceInfoProps {
  piece: Piece;
  locale?: Locale;
}

export function PieceInfo({ piece, locale = "fr" }: PieceInfoProps) {
  const isEn = locale === "en";
  // The button opens the contact form in a dialog on this page; the /contact
  // link (prefilled with this piece) is only the no-JavaScript fallback.
  const route = piece.category === "antiquite" ? "antiquites" : "travaux";
  const contactHref = `${getPath(locale, "contact")}?${new URLSearchParams({
    piece: piece.title,
    slug: piece.slug,
    url: `${SITE_URL}${getPath(locale, route, piece.slug)}`,
  })}`;
  const photo = piece.photos[0];

  return (
    <div className="space-y-6">
      {/* Title */}
      <h1 className="font-serif text-3xl md:text-4xl tracking-wide leading-tight">
        {piece.title}
      </h1>

      {/* Price and status */}
      <div className="flex items-center gap-4">
        <span className="text-lg text-text-secondary">
          {formatPrice(piece.price, piece.showPrice, locale)}
        </span>
        {piece.status === "sold" && (
          <span className="inline-block px-3 py-1 bg-sold-badge/20 text-sold-badge text-xs tracking-wider uppercase font-sans">
            {isEn ? "Sold" : "Vendu"}
          </span>
        )}
        {piece.workInProgress && (
          <span className="inline-block px-3 py-1 bg-accent/10 text-accent text-xs tracking-wider uppercase font-sans">
            {isEn ? "In progress" : "En cours"}
          </span>
        )}
      </div>

      {/* Description */}
      {piece.description && (
        <div
          className="text-text-secondary leading-relaxed [&_p]:mb-4"
          dangerouslySetInnerHTML={{ __html: piece.description }}
        />
      )}

      {/* Details */}
      <div className="border-t border-border-custom pt-6 space-y-3">
        {piece.period && (
          <DetailRow
            label={isEn ? "Period" : "\u00C9poque"}
            value={piece.period}
          />
        )}
        {piece.materials && (
          <DetailRow
            label={isEn ? "Materials" : "Mat\u00E9riaux"}
            value={piece.materials}
          />
        )}
        {piece.dimensions && (
          <DetailRow label="Dimensions" value={piece.dimensions} />
        )}
        {piece.provenance && (
          <DetailRow label="Provenance" value={piece.provenance} />
        )}
      </div>

      {/* Contact button */}
      {piece.status !== "sold" && (
        <PieceContactButton
          locale={locale}
          slug={piece.slug}
          title={piece.title}
          photoUrl={photo?.formats?.thumbnail?.url ?? photo?.formats?.small?.url ?? photo?.url ?? null}
          meta={formatPrice(piece.price, piece.showPrice, locale)}
          label={isEn ? "Contact us about this piece" : "Contacter pour cette pi\u00E8ce"}
          fallbackHref={contactHref}
        />
      )}
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-4 text-sm">
      <span className="text-text-muted w-28 shrink-0">{label}</span>
      <span className="text-text-secondary">{value}</span>
    </div>
  );
}
