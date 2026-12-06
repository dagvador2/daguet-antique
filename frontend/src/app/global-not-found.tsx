import type { Metadata } from "next";
import Link from "next/link";
import { Cormorant_Garamond, DM_Sans } from "next/font/google";
import "./globals.css";

// Rendered for URLs that match no route at all (the root layout lives under
// [locale], so there is no shared layout to compose a 404 from).

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-cormorant",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-dm-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Page introuvable | Daguet Antique",
  robots: { index: false },
};

export default function GlobalNotFound() {
  return (
    <html lang="fr" className={`${cormorant.variable} ${dmSans.variable}`}>
      <body className="min-h-screen flex flex-col items-center justify-center px-6 text-center antialiased">
        <h1 className="font-serif text-6xl text-text-primary">404</h1>
        <p className="mt-4 text-text-secondary text-lg">
          Page introuvable &middot; Page not found
        </p>
        <Link
          href="/"
          className="mt-8 inline-block font-sans text-sm tracking-widest uppercase text-text-secondary hover:text-text-primary transition-colors border-b border-text-muted hover:border-text-primary pb-1"
        >
          Retour &agrave; l&apos;accueil &rarr;
        </Link>
      </body>
    </html>
  );
}
