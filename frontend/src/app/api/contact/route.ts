import { NextResponse } from "next/server";
import { getContactPage } from "@/lib/strapi";

interface ContactMessage {
  name: string;
  email: string;
  subject?: string;
  message: string;
}

// Values of the subject <select> in components/contact/ContactForm.tsx.
const SUBJECT_LABELS: Record<string, string> = {
  renseignement: "Renseignement",
  piece: "Pi\u00E8ce sp\u00E9cifique",
  commande: "Commande sur mesure",
  autre: "Autre",
};

// Sends the message through the Resend REST API.
// Env: RESEND_API_KEY (required), CONTACT_EMAIL_TO (defaults to the email set
// in Strapi's contact page), CONTACT_EMAIL_FROM (must use a domain verified in
// Resend; the default sandbox sender only delivers to the Resend account owner).
async function sendContactEmail(
  msg: ContactMessage
): Promise<{ ok: boolean; fallbackEmail?: string }> {
  const contact = await getContactPage().catch(() => null);
  const to = process.env.CONTACT_EMAIL_TO || contact?.email;
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey || !to) {
    console.error("Contact form: RESEND_API_KEY or recipient missing", {
      hasKey: Boolean(apiKey),
      hasRecipient: Boolean(to),
    });
    return { ok: false, fallbackEmail: to };
  }

  const subjectLabel =
    SUBJECT_LABELS[msg.subject ?? ""] ?? (msg.subject?.trim() || "Nouveau message");

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from:
        process.env.CONTACT_EMAIL_FROM ||
        "Site Daguet Antique <onboarding@resend.dev>",
      to: [to],
      reply_to: msg.email,
      subject: `[Site] ${subjectLabel} \u2014 ${msg.name}`,
      text: `Nom : ${msg.name}\nEmail : ${msg.email}\nSujet : ${subjectLabel}\n\n${msg.message}`,
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    console.error("Contact form: Resend error", res.status, await res.text());
    return { ok: false, fallbackEmail: to };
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
    const { name, email, subject, message, website } = body;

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

    const sent = await sendContactEmail({ name, email, subject, message });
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
