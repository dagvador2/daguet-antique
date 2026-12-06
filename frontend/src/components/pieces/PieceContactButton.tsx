"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import Image from "next/image";
import { ContactForm } from "@/components/contact/ContactForm";
import { getStrapiMediaUrl } from "@/lib/utils";

interface PieceContactButtonProps {
  locale: string;
  slug: string;
  title: string;
  photoUrl: string | null;
  meta: string;
  label: string;
  /** /contact link prefilled with this piece: used without JavaScript. */
  fallbackHref: string;
}

// Opens the contact form in a dialog over the piece page, so the visitor
// never leaves the piece they are asking about.
export function PieceContactButton({
  locale,
  slug,
  title,
  photoUrl,
  meta,
  label,
  fallbackHref,
}: PieceContactButtonProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  // Remounts the form each time the dialog opens (fresh state after a send).
  const [formKey, setFormKey] = useState(0);
  const isEn = locale === "en";

  function openDialog(e: MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    setFormKey((k) => k + 1);
    setOpen(true);
    dialogRef.current?.showModal();
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  // Lock page scroll while the dialog is open.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <>
      <a
        href={fallbackHref}
        onClick={openDialog}
        className="inline-block w-full text-center py-3 bg-accent text-white text-sm tracking-widest uppercase hover:bg-accent-hover transition-colors"
      >
        {label}
      </a>

      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          // Click on the backdrop (outside the panel) closes the dialog.
          if (e.target === e.currentTarget) closeDialog();
        }}
        aria-labelledby="piece-contact-title"
        className="m-auto w-[calc(100%-2rem)] max-w-lg max-h-[calc(100dvh-2rem)] p-0 bg-bg-primary text-text-secondary shadow-2xl backdrop:bg-black/60"
      >
        <div className="relative p-6 sm:p-8">
          <button
            type="button"
            onClick={closeDialog}
            className="absolute top-4 right-4 p-2 text-text-muted hover:text-text-primary transition-colors"
            aria-label={isEn ? "Close" : "Fermer"}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>

          <div className="flex items-center gap-4 pr-10 pb-6 mb-6 border-b border-border-custom">
            {photoUrl && (
              <div className="relative w-16 h-20 shrink-0 overflow-hidden bg-bg-secondary">
                <Image
                  src={getStrapiMediaUrl(photoUrl)}
                  alt=""
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              </div>
            )}
            <div>
              <p className="text-xs tracking-widest uppercase text-text-muted">
                {isEn ? "Enquiry about" : "Demande concernant"}
              </p>
              <h2
                id="piece-contact-title"
                className="mt-1 font-serif text-2xl leading-tight text-text-primary"
              >
                {title}
              </h2>
              <p className="mt-1 text-sm text-text-muted">{meta}</p>
            </div>
          </div>

          {open && (
            <ContactForm key={formKey} locale={locale} piece={{ slug, title }} />
          )}
        </div>
      </dialog>
    </>
  );
}
