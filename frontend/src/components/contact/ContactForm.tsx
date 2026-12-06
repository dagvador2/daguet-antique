"use client";

import { useEffect, useState, type FormEvent } from "react";

export interface ContactFormPiece {
  slug: string;
  title: string;
}

interface ContactFormProps {
  locale?: string;
  /** When set (piece page dialog), the message is about this piece. */
  piece?: ContactFormPiece;
}

const STRINGS = {
  fr: {
    subjects: [
      { value: "renseignement", label: "Renseignement" },
      { value: "piece", label: "Pièce spécifique" },
      { value: "commande", label: "Commande sur mesure" },
      { value: "autre", label: "Autre" },
    ],
    name: "Nom",
    email: "Email",
    subject: "Sujet",
    message: "Message",
    send: "Envoyer",
    sending: "Envoi en cours…",
    nameError: "Veuillez entrer votre nom",
    emailError: "Veuillez entrer votre email",
    emailInvalid: "Veuillez entrer un email valide",
    messageError: "Veuillez entrer un message",
    genericError: "Une erreur est survenue. Veuillez réessayer.",
    thanks: "Merci pour votre message",
    thanksBody:
      "Nous vous répondrons dans les meilleurs délais. Un e-mail de confirmation vient de vous être envoyé.",
    intro: (title: string, url?: string | null) =>
      `Bonjour, je suis intéressé(e) par la pièce « ${title} »${url ? ` (${url})` : ""}.\n\n`,
  },
  en: {
    subjects: [
      { value: "renseignement", label: "General enquiry" },
      { value: "piece", label: "Specific piece" },
      { value: "commande", label: "Custom order" },
      { value: "autre", label: "Other" },
    ],
    name: "Name",
    email: "Email",
    subject: "Subject",
    message: "Message",
    send: "Send",
    sending: "Sending…",
    nameError: "Please enter your name",
    emailError: "Please enter your email",
    emailInvalid: "Please enter a valid email",
    messageError: "Please enter a message",
    genericError: "Something went wrong. Please try again.",
    thanks: "Thank you for your message",
    thanksBody:
      "We will get back to you as soon as possible. A confirmation email is on its way.",
    intro: (title: string, url?: string | null) =>
      `Hello, I am interested in the piece “${title}”${url ? ` (${url})` : ""}.\n\n`,
  },
};

const fieldClass =
  "w-full px-4 py-3 bg-white border border-border-custom text-text-primary text-sm focus:outline-none focus:border-accent transition-colors";

export function ContactForm({ locale = "fr", piece }: ContactFormProps) {
  const t = locale === "en" ? STRINGS.en : STRINGS.fr;
  const [honeypot, setHoneypot] = useState("");
  // Piece the message is about: from the prop (dialog on a piece page) or from
  // ?slug=&piece= on the contact page.
  const [pieceRef, setPieceRef] = useState<ContactFormPiece | null>(piece ?? null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    subject: piece ? "piece" : "renseignement",
    message: piece ? t.intro(piece.title) : "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [serverError, setServerError] = useState<string | null>(null);

  // Arriving on /contact from a piece link (?piece=<title>&slug=<slug>&url=):
  // preselect the "specific piece" subject and start the message with the
  // piece reference. Read after mount because the contact page is static.
  useEffect(() => {
    if (piece) return;
    const params = new URLSearchParams(window.location.search);
    const title = params.get("piece");
    if (!title) return;
    const slug = params.get("slug");
    const intro = (locale === "en" ? STRINGS.en : STRINGS.fr).intro(title, params.get("url"));
    /* eslint-disable react-hooks/set-state-in-effect */
    if (slug) setPieceRef({ slug, title });
    setForm((f) => (f.message ? f : { ...f, subject: "piece", message: intro }));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [locale, piece]);

  function validate() {
    const newErrors: Record<string, string> = {};
    if (!form.name.trim()) newErrors.name = t.nameError;
    if (!form.email.trim()) {
      newErrors.email = t.emailError;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      newErrors.email = t.emailInvalid;
    }
    if (!form.message.trim()) newErrors.message = t.messageError;
    return newErrors;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const newErrors = validate();
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setStatus("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          locale,
          pieceSlug: pieceRef?.slug,
          website: honeypot,
        }),
      });

      if (res.ok) {
        setStatus("success");
        setForm({ name: "", email: "", subject: "renseignement", message: "" });
      } else {
        const data = await res.json().catch(() => null);
        setServerError(typeof data?.error === "string" ? data.error : null);
        setStatus("error");
      }
    } catch {
      setServerError(null);
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div className="text-center py-12" role="status">
        <h3 className="font-serif text-2xl text-text-primary">{t.thanks}</h3>
        <p className="mt-3 text-text-secondary">{t.thanksBody}</p>
      </div>
    );
  }

  const idPrefix = piece ? "piece-contact" : "contact";

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* Honeypot - hidden from users */}
      <div className="absolute opacity-0 pointer-events-none" aria-hidden="true" tabIndex={-1}>
        <input
          type="text"
          name="website"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          autoComplete="off"
          tabIndex={-1}
        />
      </div>

      {/* Name */}
      <div>
        <label htmlFor={`${idPrefix}-name`} className="block text-sm text-text-secondary mb-2">
          {t.name} *
        </label>
        <input
          type="text"
          id={`${idPrefix}-name`}
          name="name"
          autoComplete="name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className={fieldClass}
        />
        {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}
      </div>

      {/* Email */}
      <div>
        <label htmlFor={`${idPrefix}-email`} className="block text-sm text-text-secondary mb-2">
          {t.email} *
        </label>
        <input
          type="email"
          id={`${idPrefix}-email`}
          name="email"
          autoComplete="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className={fieldClass}
        />
        {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
      </div>

      {/* Subject (implicit when the form is about a given piece) */}
      {!piece && (
        <div>
          <label htmlFor={`${idPrefix}-subject`} className="block text-sm text-text-secondary mb-2">
            {t.subject}
          </label>
          <select
            id={`${idPrefix}-subject`}
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className={fieldClass}
          >
            {t.subjects.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Message */}
      <div>
        <label htmlFor={`${idPrefix}-message`} className="block text-sm text-text-secondary mb-2">
          {t.message} *
        </label>
        <textarea
          id={`${idPrefix}-message`}
          rows={piece ? 5 : 6}
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          className={`${fieldClass} resize-vertical`}
        />
        {errors.message && <p className="mt-1 text-sm text-red-600">{errors.message}</p>}
      </div>

      {status === "error" && (
        <p className="text-sm text-red-600">{serverError ?? t.genericError}</p>
      )}

      <button
        type="submit"
        disabled={status === "sending"}
        className="w-full py-3 bg-accent text-white text-sm tracking-widest uppercase hover:bg-accent-hover transition-colors disabled:opacity-50"
      >
        {status === "sending" ? t.sending : t.send}
      </button>
    </form>
  );
}
