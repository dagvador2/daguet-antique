"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ScrollReveal } from "@/components/ui/ScrollReveal";

interface Slide {
  src: string;
  width: number;
  height: number;
  alt: { fr: string; en: string };
}

// Photos live in public/images/atelier (resized, metadata stripped).
const SLIDES: Slide[] = [
  {
    src: "/images/atelier/christophe-daguet-sculptures-bois.jpg",
    width: 1170,
    height: 1562,
    alt: {
      fr: "Christophe Daguet entre trois grandes sculptures en bois massif",
      en: "Christophe Daguet among three tall solid wood sculptures",
    },
  },
  {
    src: "/images/atelier/miroirs-organiques-foret.jpg",
    width: 2000,
    height: 1500,
    alt: {
      fr: "Miroirs aux formes organiques suspendus aux arbres d’une forêt",
      en: "Organic-shaped mirrors hanging on trees in a forest",
    },
  },
  {
    src: "/images/atelier/buffet-sculpte-objets-bois.jpg",
    width: 1500,
    height: 2000,
    alt: {
      fr: "Buffet sculpté surmonté de sculptures et d’objets en bois",
      en: "Carved sideboard topped with wooden sculptures and objects",
    },
  },
  {
    src: "/images/atelier/paravent-sculpte-bois-sombre.jpg",
    width: 2000,
    height: 1333,
    alt: {
      fr: "Paravent sculpté en bois sombre aux formes ajourées",
      en: "Openwork carved screen in dark wood",
    },
  },
  {
    src: "/images/atelier/sculptures-bois-brut-atelier.jpg",
    width: 1500,
    height: 2000,
    alt: {
      fr: "Sculptures en bois brut entrelacées dans l’atelier",
      en: "Intertwined raw wood sculptures in the workshop",
    },
  },
  {
    src: "/images/atelier/paravents-bois-atelier.jpg",
    width: 1333,
    height: 2000,
    alt: {
      fr: "Christophe Daguet devant des paravents en bois aux formes de galets",
      en: "Christophe Daguet in front of pebble-shaped wooden screens",
    },
  },
];

const AUTOPLAY_MS = 5000;
const RESUME_AFTER_MS = 10000;
// Aligns the first slide with the site's max-w-7xl / px-6 container.
const GUTTER = "max(1.5rem, calc((100vw - 80rem) / 2 + 1.5rem))";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function AtelierCarousel({ locale = "fr" }: { locale?: string }) {
  const isEn = locale === "en";
  const trackRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A manual action pauses the autoplay for a while.
  const holdAutoplay = useCallback(() => {
    setPaused(true);
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => setPaused(false), RESUME_AFTER_MS);
  }, []);

  // Moves from the current scroll position (not the counter): near the end of
  // the track several slides share the same, clamped, position.
  const step = useCallback((direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const gutter = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
    const max = track.scrollWidth - track.clientWidth;
    const stops = Array.from(track.children).map((c) =>
      Math.min((c as HTMLElement).offsetLeft - gutter, max)
    );
    const current = track.scrollLeft;
    const target =
      direction === 1
        ? stops.find((s) => s > current + 4) ?? 0
        : [...stops].reverse().find((s) => s < current - 4) ?? max;
    track.scrollTo({ left: target, behavior: "smooth" });
  }, []);

  const go = useCallback(
    (direction: 1 | -1) => {
      holdAutoplay();
      step(direction);
    },
    [holdAutoplay, step]
  );

  // Current slide = the one closest to the left gutter (last one at the end).
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const gutter = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
        if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 4) {
          setIndex(SLIDES.length - 1);
          return;
        }
        let best = 0;
        let bestDistance = Infinity;
        Array.from(track.children).forEach((child, i) => {
          const d = Math.abs((child as HTMLElement).offsetLeft - gutter - track.scrollLeft);
          if (d < bestDistance) {
            bestDistance = d;
            best = i;
          }
        });
        setIndex(best);
      });
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      track.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  // Autoplay only while visible, not hovered/touched, and motion is allowed.
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener("change", update);

    const section = sectionRef.current;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.35 }
    );
    if (section) observer.observe(section);

    return () => {
      media.removeEventListener("change", update);
      observer.disconnect();
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
    };
  }, []);

  useEffect(() => {
    if (paused || !inView || reducedMotion) return;
    const id = setInterval(() => {
      if (document.hidden) return;
      step(1);
    }, AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [inView, paused, reducedMotion, step]);

  return (
    <section
      ref={sectionRef}
      className="py-20 md:py-28 overflow-hidden"
      aria-roledescription="carousel"
      aria-label={isEn ? "Workshop photos" : "Photos de l’atelier"}
    >
      <div className="mx-auto max-w-7xl px-6">
        <ScrollReveal>
          <div className="flex items-end justify-between gap-6">
            <div>
              <p className="text-xs tracking-[0.3em] uppercase text-sold-badge">
                {isEn ? "In the workshop" : "Dans l’atelier"}
              </p>
              <h2 className="mt-3 font-serif text-3xl md:text-5xl tracking-wide text-text-primary">
                {isEn ? "Sculpted by hand" : "Sculpté à la main"}
              </h2>
            </div>

            <div className="hidden sm:flex items-center gap-6">
              <p className="font-serif text-lg text-text-muted tabular-nums" aria-live="polite">
                <span className="text-text-primary">{pad(index + 1)}</span>
                <span className="mx-2">&mdash;</span>
                {pad(SLIDES.length)}
              </p>
              <div className="flex gap-2">
                <ArrowButton
                  direction={-1}
                  label={isEn ? "Previous photo" : "Photo précédente"}
                  onClick={() => go(-1)}
                />
                <ArrowButton
                  direction={1}
                  label={isEn ? "Next photo" : "Photo suivante"}
                  onClick={() => go(1)}
                />
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>

      <ScrollReveal delay={0.15}>
        <div
          ref={trackRef}
          tabIndex={0}
          aria-label={isEn ? "Photos, scroll sideways" : "Photos, faire défiler horizontalement"}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onPointerDown={holdAutoplay}
          onWheel={(e) => {
            if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) holdAutoplay();
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") {
              e.preventDefault();
              go(1);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              go(-1);
            }
          }}
          style={{ paddingInline: GUTTER, scrollPaddingInline: GUTTER }}
          className="mt-10 md:mt-14 flex gap-4 md:gap-6 overflow-x-auto snap-x snap-mandatory overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/40"
        >
          {SLIDES.map((slide, i) => (
            <figure
              key={slide.src}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} / ${SLIDES.length}`}
              style={{ aspectRatio: `${slide.width} / ${slide.height}` }}
              // The last slide snaps to the end: on wide screens the final
              // slides cannot reach the left gutter, the track end comes first.
              className="group relative shrink-0 snap-start last:snap-end overflow-hidden bg-bg-secondary h-[58vh] max-h-[460px] sm:max-h-[520px] lg:h-[640px] lg:max-h-[72vh] max-w-[86vw]"
            >
              <Image
                src={slide.src}
                alt={slide.alt[isEn ? "en" : "fr"]}
                fill
                sizes="(max-width: 640px) 86vw, (max-width: 1024px) 60vw, 50vw"
                className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.04]"
                priority={false}
              />
              <div
                className={`pointer-events-none absolute inset-0 bg-bg-primary transition-opacity duration-700 ${
                  i === index ? "opacity-0" : "opacity-25"
                }`}
              />
            </figure>
          ))}
        </div>
      </ScrollReveal>

      {/* Progress + mobile controls */}
      <div className="mx-auto max-w-7xl px-6 mt-8 flex items-center gap-6">
        <div className="relative h-px flex-1 bg-border-custom">
          <div
            className="absolute inset-y-0 left-0 bg-text-primary transition-[width] duration-700 ease-out"
            style={{ width: `${((index + 1) / SLIDES.length) * 100}%` }}
          />
        </div>
        <div className="flex sm:hidden items-center gap-2">
          <ArrowButton
            direction={-1}
            label={isEn ? "Previous photo" : "Photo précédente"}
            onClick={() => go(-1)}
          />
          <ArrowButton
            direction={1}
            label={isEn ? "Next photo" : "Photo suivante"}
            onClick={() => go(1)}
          />
        </div>
      </div>
    </section>
  );
}

function ArrowButton({
  direction,
  label,
  onClick,
}: {
  direction: 1 | -1;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="w-11 h-11 rounded-full border border-border-custom text-text-secondary flex items-center justify-center hover:border-text-primary hover:text-text-primary hover:bg-bg-secondary transition-colors"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        aria-hidden="true"
        className={direction === -1 ? "rotate-180" : undefined}
      >
        <path d="M4 12h16M14 6l6 6-6 6" />
      </svg>
    </button>
  );
}
