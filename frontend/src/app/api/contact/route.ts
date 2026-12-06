import { NextResponse, after } from "next/server";
import { getContactPage, getPieceBySlug } from "@/lib/strapi";
import { getPath } from "@/lib/routes";
import { SITE_URL } from "@/lib/site";
import { formatPrice, getStrapiMediaUrl } from "@/lib/utils";
import {
  renderOwnerNotification,
  renderVisitorConfirmation,
  type EmailPiece,
} from "@/lib/contact-emails";

interface ContactMessage {
  name: string;
  email: string;
  subject?: string;
  message: string;
  locale: "fr" | "en";
  pieceSlug?: string;
}

// Values of the subject <select> in components/contact/ContactForm.tsx.
const SUBJECT_LABELS: Record<string, { fr: string; en: string }> = {
  renseignement: { fr: "Renseignement", en: "General enquiry" },
  piece: { fr: "Pi\u00E8ce sp\u00E9cifique", en: "Specific piece" },
  commande: { fr: "Commande sur mesure", en: "Custom order" },
  autre: { fr: "Autre", en: "Other" },
};

function subjectLabel(subject: string | undefined, locale: "fr" | "en"): string {
  return (
    SUBJECT_LABELS[subject ?? ""]?.[locale] ??
    (subject?.trim() || (locale === "en" ? "Message" : "Nouveau message"))
  );
}

// The piece is looked up server-side from its slug, so the title, photo and
// link in the emails always come from Strapi, never from the visitor.
async function loadEmailPiece(
  slug: string | undefined,
  locale: "fr" | "en"
): Promise<EmailPiece | null> {
  if (!slug || !/^[a-z0-9-]{1,200}$/.test(slug)) return null;
  const piece = await getPieceBySlug(slug, locale).catch(() => null);
  if (!piece) return null;
  const photo = piece.photos[0];
  const image = photo?.formats?.medium ?? photo?.formats?.large ?? photo;
  const isAntique = piece.category === "antiquite";
  return {
    title: piece.title,
    url: `${SITE_URL}${getPath(locale, isAntique ? "antiquites" : "travaux", piece.slug)}`,
    imageUrl: image?.url ? getStrapiMediaUrl(image.url) : null,
    priceLabel: formatPrice(piece.price, piece.showPrice, locale),
    categoryLabel: isAntique
      ? locale === "en" ? "Antique" : "Antiquit\u00E9"
      : locale === "en" ? "Creation" : "Cr\u00E9ation",
  };
}

async function sendEmail(
  apiKey: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  if (!res.ok) {
    console.error("Contact form: Resend error", res.status, await res.text());
  }
  return res.ok;
}

// Sends the message to Christophe, then (after the response) a confirmation
// to the visitor. Env: RESEND_API_KEY (required), CONTACT_EMAIL_TO (defaults
// to the email set in Strapi's contact page), CONTACT_EMAIL_FROM (must use a
// domain verified in Resend; without it no confirmation is sent, since the
// sandbox sender only delivers to the Resend account owner).
async function sendContactEmail(
  msg: ContactMessage
): Promise<{ ok: boolean; fallbackEmail?: string }> {
  const contact = await getContactPage().catch(() => null);
  const to = process.env.CONTACT_EMAIL_TO || contact?.email;
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.CONTACT_EMAIL_FROM;

  if (!apiKey || !to) {
    console.error("Contact form: RESEND_API_KEY or recipient missing", {
      hasKey: Boolean(apiKey),
      hasRecipient: Boolean(to),
    });
    return { ok: false, fallbackEmail: to };
  }

  const [pieceFr, pieceVisitor] = await Promise.all([
    loadEmailPiece(msg.pieceSlug, "fr"),
    msg.locale === "fr" ? null : loadEmailPiece(msg.pieceSlug, msg.locale),
  ]);

  const notification = renderOwnerNotification({
    name: msg.name,
    email: msg.email,
    subjectLabel: subjectLabel(msg.subject, "fr"),
    message: msg.message,
    locale: msg.locale,
    piece: pieceFr,
  });

  const sent = await sendEmail(apiKey, {
    from: from || "Site Daguet Antique <onboarding@resend.dev>",
    to: [to],
    reply_to: msg.email,
    ...notification,
  });
  if (!sent) return { ok: false, fallbackEmail: to };

  if (from) {
    after(async () => {
      const confirmation = renderVisitorConfirmation({
        locale: msg.locale,
        name: msg.name,
        subjectLabel: subjectLabel(msg.subject, msg.locale),
        message: msg.message,
        piece: msg.locale === "fr" ? pieceFr : pieceVisitor,
        contact: {
          address: contact?.address ?? "",
          phone: contact?.phone ?? "",
          email: to,
        },
      });
      await sendEmail(apiKey, {
        from,
        to: [msg.email],
        reply_to: to,
        ...confirmation,
      }).catch((err) => console.error("Contact form: confirmation failed", err));
    });
  }

  return { ok: true };
}

// Simple in-memory rate limiting
const submissions = new Map<string, number[]>();
const RATE_LIMIT_WINDOW = 60_000; // 1 minute
const MAX_SUBMISSIONS = 3;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = submissions.get(ip) ?? [];
  const recent = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW);
  submissions.set(ip, recent);
  return recent.length >= MAX_SUBMISSIONS;
}

export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";

    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: "Trop de soumissions. Veuillez r\u00E9essayer plus tard." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { name, email, subject, message, website, pieceSlug } = body;
    const locale: "fr" | "en" = body.locale === "en" ? "en" : "fr";

    // Honeypot: if "website" field is filled, silently reject
    if (website) {
      return NextResponse.json({ success: true });
    }

    // Validation
    if (!name?.trim() || !email?.trim() || !message?.trim()) {
      return NextResponse.json(
        { error: "Tous les champs obligatoires doivent \u00EAtre remplis." },
        { status: 400 }
      );
    }

    if (name.length > 200 || email.length > 200 || (subject ?? "").length > 300 || message.length > 10000) {
      return NextResponse.json({ error: "Message trop long." }, { status: 400 });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Email invalide." },
        { status: 400 }
      );
    }

    // Track submission for rate limiting
    const timestamps = submissions.get(ip) ?? [];
    timestamps.push(Date.now());
    submissions.set(ip, timestamps);

    const sent = await sendContactEmail({
      name,
      email,
      subject,
      message,
      locale,
      pieceSlug: typeof pieceSlug === "string" ? pieceSlug : undefined,
    });
    if (!sent.ok) {
      return NextResponse.json(
        {
          error: sent.fallbackEmail
            ? `L\u2019envoi a \u00E9chou\u00E9. Vous pouvez nous \u00E9crire directement \u00E0 ${sent.fallbackEmail}.`
            : "L\u2019envoi a \u00E9chou\u00E9. Veuillez r\u00E9essayer plus tard.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Erreur serveur." },
      { status: 500 }
    );
  }
}
