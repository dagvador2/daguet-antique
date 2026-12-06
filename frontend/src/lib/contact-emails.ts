// HTML + plain-text emails sent by /api/contact through Resend:
// - the notification Christophe receives for every message,
// - the confirmation the visitor receives (FR or EN).
// Table layout and inline styles only: that is what email clients render.

import { SITE_URL, toE164 } from "./site";

export interface EmailPiece {
  title: string;
  url: string;
  imageUrl: string | null;
  priceLabel: string;
  categoryLabel: string;
}

export interface EmailContact {
  address: string;
  phone: string;
  email: string;
}

interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const C = {
  page: "#F2F0EC",
  card: "#FAFAF8",
  text: "#1A1A1A",
  body: "#4A4A4A",
  muted: "#8A8A8A",
  border: "#E5E3DF",
  accent: "#2C2C2C",
  bronze: "#C4A77D",
};
const SERIF = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";
const SANS = "'DM Sans', 'Helvetica Neue', Helvetica, Arial, sans-serif";

// Visitor text echoed back in the confirmation is capped so the form cannot be
// used to send arbitrary long content to arbitrary addresses.
const CONFIRMATION_EXCERPT = 600;

function esc(value: string): string {
  return value
    .normalize("NFC")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function paragraphs(value: string): string {
  return esc(value).replace(/\r?\n/g, "<br>");
}

function oneLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function excerpt(value: string, max: number): string {
  const v = value.trim();
  return v.length > max ? `${v.slice(0, max).trimEnd()}…` : v;
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
  <tr><td style="background:${C.accent};">
    <a href="${esc(href)}" style="display:inline-block;padding:14px 32px;font-family:${SANS};font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#FFFFFF;text-decoration:none;">${esc(label)}</a>
  </td></tr>
</table>`;
}

function eyebrow(label: string): string {
  return `<p style="margin:0 0 12px;font-family:${SANS};font-size:11px;letter-spacing:3px;text-transform:uppercase;color:${C.bronze};">${esc(label)}</p>`;
}

function layout(opts: {
  lang: "fr" | "en";
  preheader: string;
  tagline: string;
  hero?: string;
  body: string;
  footer: string;
}): string {
  return `<!DOCTYPE html>
<html lang="${opts.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<title>Daguet Antique</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=DM+Sans:wght@300;400;500&display=swap" rel="stylesheet">
<style>
  @media (max-width: 620px) {
    .px { padding-left: 24px !important; padding-right: 24px !important; }
    .stack, .stack td { display: block !important; width: 100% !important; }
    .stack .thumb { padding: 0 0 20px 0 !important; }
    .h1 { font-size: 28px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.page};">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:${C.card};">
    <tr><td class="px" align="center" style="padding:36px 48px 28px;border-bottom:1px solid ${C.border};">
      <a href="${SITE_URL}" style="text-decoration:none;">
        <span style="font-family:${SERIF};font-size:24px;letter-spacing:8px;color:${C.text};">DAGUET ANTIQUE</span>
      </a>
      <p style="margin:8px 0 0;font-family:${SANS};font-size:10px;letter-spacing:3px;text-transform:uppercase;color:${C.muted};">${esc(opts.tagline)}</p>
    </td></tr>
    ${opts.hero ?? ""}
    <tr><td class="px" style="padding:40px 48px 44px;font-family:${SANS};font-size:15px;line-height:1.7;color:${C.body};">
      ${opts.body}
    </td></tr>
    <tr><td class="px" align="center" style="padding:28px 48px 32px;border-top:1px solid ${C.border};font-family:${SANS};font-size:12px;line-height:1.8;color:${C.muted};">
      ${opts.footer}
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Confirmation sent to the visitor
// ---------------------------------------------------------------------------

export function renderVisitorConfirmation(opts: {
  locale: "fr" | "en";
  name: string;
  subjectLabel: string;
  message: string;
  piece: EmailPiece | null;
  contact: EmailContact;
}): RenderedEmail {
  const { piece, contact } = opts;
  const en = opts.locale === "en";
  const name = oneLine(opts.name);
  const quoted = excerpt(opts.message, CONFIRMATION_EXCERPT);
  const collectionUrl = `${SITE_URL}${en ? "/en/antiques" : "/antiquites"}`;

  const t = en
    ? {
        tagline: "Cabinetmaker · Designer · Antique dealer",
        subject: piece
          ? `Your enquiry about “${piece.title}” — Daguet Antique`
          : "Thank you for your message — Daguet Antique",
        eyebrow: piece ? "Your enquiry" : "Message received",
        title: piece ? "Thank you for your interest" : "Thank you for your message",
        hello: `Hello ${name},`,
        intro: piece
          ? `We have received your message about <strong style="color:${C.text};font-weight:500;">${esc(piece.title)}</strong>. Christophe will get back to you personally as soon as possible.`
          : "We have received your message. Christophe will get back to you personally as soon as possible.",
        yourMessage: "Your message",
        cta: piece ? "View the piece" : "Explore the collection",
        signoff: "Kind regards,",
        role: "Cabinetmaker, designer and antique dealer",
        why: "You are receiving this email because you wrote to us through the contact form on daguetantiques.com.",
        preheader: piece
          ? `We have received your enquiry about ${piece.title}.`
          : "We have received your message and will reply shortly.",
      }
    : {
        tagline: "Ébéniste · Designer · Antiquaire",
        subject: piece
          ? `Votre demande concernant « ${piece.title} » — Daguet Antique`
          : "Merci pour votre message — Daguet Antique",
        eyebrow: piece ? "Votre demande" : "Message bien reçu",
        title: piece ? "Merci pour votre intérêt" : "Merci pour votre message",
        hello: `Bonjour ${name},`,
        intro: piece
          ? `Nous avons bien reçu votre message au sujet de <strong style="color:${C.text};font-weight:500;">${esc(piece.title)}</strong>. Christophe vous répondra personnellement dans les meilleurs délais.`
          : "Nous avons bien reçu votre message. Christophe vous répondra personnellement dans les meilleurs délais.",
        yourMessage: "Votre message",
        cta: piece ? "Revoir la pièce" : "Découvrir la collection",
        signoff: "À très bientôt,",
        role: "Ébéniste, designer et antiquaire",
        why: "Vous recevez cet e-mail suite à votre message envoyé depuis le formulaire de daguetantiques.com.",
        preheader: piece
          ? `Nous avons bien reçu votre demande concernant ${piece.title}.`
          : "Nous avons bien reçu votre message et vous répondrons rapidement.",
      };

  const hero =
    piece?.imageUrl
      ? `<tr><td class="px" align="center" style="padding:40px 48px 0;">
      <a href="${esc(piece.url)}"><img src="${esc(piece.imageUrl)}" width="380" alt="${esc(piece.title)}" style="display:block;width:100%;max-width:380px;height:auto;border:0;"></a>
    </td></tr>`
      : undefined;

  const pieceLine = piece
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 0;border-top:1px solid ${C.border};border-bottom:1px solid ${C.border};">
        <tr><td style="padding:18px 0;">
          <p style="margin:0;font-family:${SERIF};font-size:22px;line-height:1.3;color:${C.text};">${esc(piece.title)}</p>
          <p style="margin:4px 0 0;font-size:13px;color:${C.muted};">${esc(piece.categoryLabel)} · ${esc(piece.priceLabel)}</p>
        </td></tr>
      </table>`
    : "";

  const body = `
      ${eyebrow(t.eyebrow)}
      <h1 class="h1" style="margin:0 0 24px;font-family:${SERIF};font-size:34px;font-weight:400;line-height:1.2;color:${C.text};">${t.title}</h1>
      <p style="margin:0 0 14px;">${esc(t.hello)}</p>
      <p style="margin:0;">${t.intro}</p>
      ${pieceLine}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 36px;">
        <tr><td style="border-left:2px solid ${C.bronze};background:${C.page};padding:18px 22px;">
          <p style="margin:0 0 8px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${C.muted};">${t.yourMessage}${piece ? "" : ` · ${esc(opts.subjectLabel)}`}</p>
          <p style="margin:0;font-size:14px;line-height:1.7;color:${C.body};font-style:italic;">${paragraphs(quoted)}</p>
        </td></tr>
      </table>
      ${button(piece?.url ?? collectionUrl, t.cta)}
      <p style="margin:40px 0 0;">${t.signoff}</p>
      <p style="margin:4px 0 0;font-family:${SERIF};font-size:24px;color:${C.text};">Christophe Daguet</p>
      <p style="margin:2px 0 0;font-size:13px;color:${C.muted};">${t.role}</p>`;

  const footerLines = [
    contact.address && esc(contact.address),
    [
      contact.phone &&
        `<a href="tel:${esc(toE164(contact.phone))}" style="color:${C.muted};text-decoration:none;">${esc(contact.phone)}</a>`,
      `<a href="${SITE_URL}" style="color:${C.muted};text-decoration:none;">daguetantiques.com</a>`,
    ]
      .filter(Boolean)
      .join(" · "),
    `<span style="font-size:11px;">${t.why}</span>`,
  ].filter(Boolean);

  const html = layout({
    lang: opts.locale,
    preheader: t.preheader,
    tagline: t.tagline,
    hero,
    body,
    footer: footerLines.join("<br>"),
  });

  const text = [
    t.hello,
    "",
    t.intro.replace(/<[^>]+>/g, ""),
    piece ? `\n${piece.title} — ${piece.priceLabel}\n${piece.url}` : "",
    "",
    `${t.yourMessage} :`,
    quoted,
    "",
    t.signoff,
    "Christophe Daguet",
    t.role,
    "",
    [contact.address, contact.phone, "daguetantiques.com"].filter(Boolean).join(" · "),
  ].join("\n");

  return { subject: t.subject, html, text };
}

// ---------------------------------------------------------------------------
// Notification sent to Christophe (always in French)
// ---------------------------------------------------------------------------

export function renderOwnerNotification(opts: {
  name: string;
  email: string;
  subjectLabel: string;
  message: string;
  locale: "fr" | "en";
  piece: EmailPiece | null;
}): RenderedEmail {
  const { piece } = opts;
  const name = oneLine(opts.name);
  const replySubject = piece
    ? `Re: ${piece.title} — Daguet Antique`
    : "Re: votre message — Daguet Antique";
  const replyHref = `mailto:${opts.email}?subject=${encodeURIComponent(replySubject)}`;

  const pieceCard = piece
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 32px;border:1px solid ${C.border};background:#FFFFFF;">
        <tr class="stack">
          ${
            piece.imageUrl
              ? `<td class="thumb" width="180" valign="top" style="padding:0;width:180px;">
            <a href="${esc(piece.url)}"><img src="${esc(piece.imageUrl)}" width="180" alt="${esc(piece.title)}" style="display:block;width:100%;height:auto;border:0;"></a>
          </td>`
              : ""
          }
          <td valign="middle" style="padding:20px 24px;">
            ${eyebrow("Pièce concernée")}
            <p style="margin:0;font-family:${SERIF};font-size:24px;line-height:1.25;color:${C.text};">${esc(piece.title)}</p>
            <p style="margin:6px 0 14px;font-size:13px;color:${C.muted};">${esc(piece.categoryLabel)} · ${esc(piece.priceLabel)}</p>
            <a href="${esc(piece.url)}" style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${C.accent};">Voir la fiche →</a>
          </td>
        </tr>
      </table>`
    : "";

  const langNote =
    opts.locale === "en"
      ? `<p style="margin:6px 0 0;font-size:13px;color:${C.bronze};">Message envoyé depuis la version anglaise du site : répondre de préférence en anglais.</p>`
      : "";

  const body = `
      ${eyebrow(piece ? "Demande pour une pièce" : `Nouveau message · ${opts.subjectLabel}`)}
      <h1 class="h1" style="margin:0 0 28px;font-family:${SERIF};font-size:32px;font-weight:400;line-height:1.2;color:${C.text};">${esc(name)} vous a écrit</h1>
      ${pieceCard}
      <p style="margin:0 0 4px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${C.muted};">De</p>
      <p style="margin:0;font-size:16px;color:${C.text};">${esc(name)}</p>
      <p style="margin:2px 0 0;"><a href="mailto:${esc(opts.email)}" style="color:${C.body};">${esc(opts.email)}</a></p>
      ${langNote}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 36px;">
        <tr><td style="border-left:2px solid ${C.bronze};background:${C.page};padding:20px 24px;">
          <p style="margin:0 0 10px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${C.muted};">Message</p>
          <p style="margin:0;font-size:15px;line-height:1.75;color:${C.text};">${paragraphs(opts.message)}</p>
        </td></tr>
      </table>
      ${button(replyHref, `Répondre à ${name}`)}
      <p style="margin:20px 0 0;text-align:center;font-size:12px;color:${C.muted};">Vous pouvez aussi simplement répondre à cet e-mail.</p>`;

  const html = layout({
    lang: "fr",
    preheader: piece
      ? `${name} s’intéresse à ${piece.title}`
      : `${name} : ${excerpt(opts.message, 90)}`,
    tagline: "Nouvelle demande via le site",
    body,
    footer: `Message envoyé depuis le formulaire de contact de <a href="${SITE_URL}" style="color:${C.muted};">daguetantiques.com</a>`,
  });

  const text = [
    `Nom : ${name}`,
    `Email : ${opts.email}`,
    `Sujet : ${opts.subjectLabel}`,
    ...(opts.locale === "en" ? ["Langue : anglais"] : []),
    ...(piece ? [`Pièce : ${piece.title} (${piece.priceLabel})`, piece.url] : []),
    "",
    opts.message,
  ].join("\n");

  return {
    subject: piece
      ? `[Site] ${piece.title} — ${name}`
      : `[Site] ${opts.subjectLabel} — ${name}`,
    html,
    text,
  };
}
