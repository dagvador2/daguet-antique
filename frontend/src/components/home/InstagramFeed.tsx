import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";

export function InstagramFeed({ locale = "fr" }: { locale?: string }) {
  const isEn = locale === "en";
  return (
    <section className="py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-6 text-center">
        <ScrollReveal>
          <h2 className="font-serif text-3xl md:text-4xl tracking-wide">
            {isEn ? "Follow us" : "Suivez-nous"}
          </h2>
          <p className="mt-4 text-text-muted text-sm tracking-wider">
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-text-primary transition-colors"
            >
              @{INSTAGRAM_HANDLE}
            </a>
          </p>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-block font-sans text-sm tracking-widest uppercase text-text-secondary hover:text-text-primary transition-colors border-b border-text-muted hover:border-text-primary pb-1"
          >
            {isEn ? "View on Instagram" : "Voir sur Instagram"} &rarr;
          </a>
        </ScrollReveal>
      </div>
    </section>
  );
}
