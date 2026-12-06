import type { Metadata } from "next";
import { Hero } from "@/components/home/Hero";
import { AtelierCarousel } from "@/components/home/AtelierCarousel";
import { LatestPieces } from "@/components/home/LatestPieces";
import { IntroBlock } from "@/components/home/IntroBlock";
import { InstagramFeed } from "@/components/home/InstagramFeed";
import { getAlternates } from "@/lib/routes";
import { hasLocale, type Locale } from "@/lib/i18n";
import { getHomepage } from "@/lib/strapi";
import { getStrapiMediaUrl } from "@/lib/utils";
import { notFound } from "next/navigation";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const homepage = await getHomepage(locale);
  return {
    openGraph: homepage.heroImage
      ? { images: [{ url: getStrapiMediaUrl(homepage.heroImage.url) }] }
      : undefined,
    alternates: getAlternates(locale as Locale, "home"),
  };
}

export default async function Home({ params }: PageProps) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();

  return (
    <>
      <Hero locale={locale} />
      <AtelierCarousel locale={locale} />
      <LatestPieces locale={locale} />
      <IntroBlock locale={locale} />
      <InstagramFeed locale={locale} />
    </>
  );
}
