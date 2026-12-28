import type { Metadata } from "next";
import { EB_Garamond, Inter } from "next/font/google";
import "./globals.css";
import "../styles/tokens.css";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { TranslationProvider } from "@/components/layout/translation-context";
import { ADSENSE_PUBLISHER_ID, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { getPublishedArticles, getTranslationsForArticle } from "@/lib/content";
import { DEFAULT_OG_IMAGE, feedAlternate } from "@/lib/page-metadata";
import { ThemeProvider } from "next-themes";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const displaySerif = EB_Garamond({
  variable: "--font-display",
  subsets: ["latin"],
  // EB Garamond doesn't provide 300 on Google Fonts; keep 400 as the lightest.
  // The editorial "lighter display" feel is achieved via tracking + size + color,
  // not ultra-light font weight.
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "en_US",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    siteName: SITE_NAME,
    url: SITE_URL,
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: SITE_NAME }],
  },
  twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  manifest: "/site.webmanifest",
  // Pages without createPageMetadata (CV, /create) are English-only.
  alternates: { types: feedAlternate("en") },
};

// Article path -> translated article path, for the EN/ID toggle.
async function getTranslationMap(): Promise<Record<string, string>> {
  const articles = await getPublishedArticles();
  const map: Record<string, string> = {};
  for (const article of articles) {
    const [translation] = await getTranslationsForArticle(article);
    if (translation) {
      map[`/${article.locale}/${article.domain}/${article.slug}`] =
        `/${translation.locale}/${translation.domain}/${translation.slug}`;
    }
  }
  return map;
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const translations = await getTranslationMap();

  return (
    <html
      lang="en"
      className={`${inter.variable} ${displaySerif.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Plain tag, not next/script: AdSense must find it in the static HTML head. */}
        <script
          async
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${ADSENSE_PUBLISHER_ID}`}
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-full bg-canvas text-ink" suppressHydrationWarning>
        <ThemeProvider attribute="data-theme" defaultTheme="system" enableSystem>
          <TranslationProvider translations={translations}>
            <div className="flex min-h-screen flex-col">
              <SiteHeader />
              <main className="flex-1">{children}</main>
              <SiteFooter />
            </div>
          </TranslationProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}