import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/sections/page-hero";
import { createPageMetadata } from "@/lib/page-metadata";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, WHATSAPP_URL, isSiteLocale, pick, type Localized } from "@/lib/site";

type Params = { locale: string };

type PolicySection = {
  title: Localized;
  paragraphs?: Localized[];
  points?: Localized[];
  links?: { label: Localized; href: string }[];
};

/** Change this date whenever the policy text changes. */
const UPDATED_AT = "2026-12-28";

const COPY = {
  title: { en: "Privacy Policy", id: "Kebijakan Privasi" },
  metaDescription: {
    en: "What data ranmaul.com and its third-party services use, how Google AdSense uses cookies, and how to opt out of personalized ads.",
    id: "Data apa yang dipakai ranmaul.com dan layanan pihak ketiganya, bagaimana Google AdSense memakai cookie, dan cara menolak iklan yang dipersonalisasi.",
  },
  heroDescription: {
    en: "This is a personal site. It has no accounts, no contact forms, and no analytics. It does use a few outside services, and this page explains what they do.",
    id: "Ini situs pribadi. Tidak ada akun, formulir kontak, atau analytics. Situs ini memakai beberapa layanan luar, dan halaman ini menjelaskan apa yang mereka lakukan.",
  },
  updated: { en: "Last updated", id: "Terakhir diperbarui" },
};

const SECTIONS: PolicySection[] = [
  {
    title: { en: "Advertising and cookies", id: "Iklan dan cookie" },
    paragraphs: [
      {
        en: "This site uses Google AdSense to show ads.",
        id: "Situs ini memakai Google AdSense untuk menampilkan iklan.",
      },
    ],
    points: [
      {
        en: "Third-party vendors, including Google, use cookies to serve ads based on your earlier visits to this site or other sites.",
        id: "Vendor pihak ketiga, termasuk Google, memakai cookie untuk menayangkan iklan berdasarkan kunjunganmu sebelumnya ke situs ini atau situs lain.",
      },
      {
        en: "Google's advertising cookies let Google and its partners serve ads to you based on your visits to this site and other sites on the internet.",
        id: "Cookie iklan Google memungkinkan Google dan mitranya menayangkan iklan berdasarkan kunjunganmu ke situs ini dan situs lain di internet.",
      },
      {
        en: "Google and its partners may also use your IP address, web beacons, and other identifiers to serve and measure ads.",
        id: "Google dan mitranya juga bisa memakai alamat IP, web beacon, dan pengenal lain untuk menayangkan dan mengukur iklan.",
      },
    ],
    links: [
      {
        label: { en: "How Google uses data from sites that use its services", id: "Cara Google memakai data dari situs yang memakai layanannya" },
        href: "https://policies.google.com/technologies/partner-sites",
      },
    ],
  },
  {
    title: { en: "Your ad choices", id: "Pilihan iklanmu" },
    paragraphs: [
      {
        en: "You can turn off personalized ads from Google in Ads Settings. For other vendors that use cookies for personalized ads, you can opt out at aboutads.info. You may still see ads, but they will be less related to your interests.",
        id: "Kamu bisa mematikan iklan Google yang dipersonalisasi di Setelan Iklan. Untuk vendor lain yang memakai cookie untuk iklan yang dipersonalisasi, kamu bisa menolaknya di aboutads.info. Iklan mungkin tetap muncul, tetapi kurang sesuai dengan minatmu.",
      },
      {
        en: "You can also block or delete cookies in your browser settings. The articles still work without them.",
        id: "Kamu juga bisa memblokir atau menghapus cookie lewat pengaturan browser. Artikel di situs ini tetap bisa dibaca tanpa cookie.",
      },
    ],
    links: [
      { label: { en: "Google Ads Settings", id: "Setelan Iklan Google" }, href: "https://www.google.com/settings/ads" },
      { label: { en: "aboutads.info opt-out page", id: "Halaman opt-out aboutads.info" }, href: "https://optout.aboutads.info/" },
    ],
  },
  {
    title: { en: "Other services on this site", id: "Layanan lain di situs ini" },
    paragraphs: [
      {
        en: "When a page loads content from these services, they receive technical data such as your IP address and browser type. They may set their own cookies.",
        id: "Saat halaman memuat konten dari layanan berikut, mereka menerima data teknis seperti alamat IP dan jenis browser. Mereka mungkin memasang cookie sendiri.",
      },
    ],
    points: [
      {
        en: "Cloudflare hosts the site and its media files, and protects the site from bots and attacks.",
        id: "Cloudflare meng-host situs ini beserta file medianya, dan melindungi situs dari bot dan serangan.",
      },
      {
        en: "Instagram (Meta) provides the embedded drone videos.",
        id: "Instagram (Meta) menyediakan video drone yang di-embed.",
      },
      {
        en: "Esri provides the satellite images for the flight map on the Drone Portfolio page.",
        id: "Esri menyediakan citra satelit untuk peta penerbangan di halaman Drone Portfolio.",
      },
    ],
    links: [
      { label: { en: "Cloudflare privacy policy", id: "Kebijakan privasi Cloudflare" }, href: "https://www.cloudflare.com/privacypolicy/" },
      { label: { en: "Meta privacy policy", id: "Kebijakan privasi Meta" }, href: "https://www.facebook.com/privacy/policy/" },
      { label: { en: "Esri privacy statement", id: "Pernyataan privasi Esri" }, href: "https://www.esri.com/en-us/privacy/overview" },
    ],
  },
  {
    title: { en: "What this site stores", id: "Apa yang disimpan situs ini" },
    paragraphs: [
      {
        en: "The site saves your light or dark theme choice in your browser. That choice stays on your device.",
        id: "Situs ini menyimpan pilihan tema terang atau gelap di browsermu. Pilihan itu tetap berada di perangkatmu.",
      },
      {
        en: "If you message me on Instagram or WhatsApp, I receive what you send, plus your profile or phone number. I use it to reply to you and to arrange the work you ask for.",
        id: "Kalau kamu mengirim pesan lewat Instagram atau WhatsApp, saya menerima isi pesanmu serta profil atau nomor teleponmu. Saya memakainya untuk membalas pesanmu dan mengatur pekerjaan yang kamu minta.",
      },
    ],
  },
  {
    title: { en: "Links to other sites", id: "Tautan ke situs lain" },
    paragraphs: [
      {
        en: "Articles link to other sites. Those sites have their own privacy policies.",
        id: "Artikel di sini menautkan ke situs lain. Situs-situs itu punya kebijakan privasi sendiri.",
      },
    ],
  },
  {
    title: { en: "Changes and questions", id: "Perubahan dan pertanyaan" },
    paragraphs: [
      {
        en: "If this policy changes, the new version and its date appear on this page. For questions, or to ask me to delete your messages, contact me here:",
        id: "Kalau kebijakan ini berubah, versi baru dan tanggalnya akan muncul di halaman ini. Untuk pertanyaan, atau untuk meminta saya menghapus pesanmu, hubungi saya di sini:",
      },
    ],
    links: [
      { label: { en: `Instagram @${INSTAGRAM_HANDLE}`, id: `Instagram @${INSTAGRAM_HANDLE}` }, href: INSTAGRAM_URL },
      { label: { en: "WhatsApp", id: "WhatsApp" }, href: WHATSAPP_URL },
    ],
  },
];

export function generateStaticParams() {
  return [{ locale: "en" }, { locale: "id" }];
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { locale } = await params;
  return createPageMetadata(pick(COPY.title, locale), pick(COPY.metaDescription, locale), {
    path: `/${locale}/privacy`,
    locale,
    localizedPath: "/{locale}/privacy",
  });
}

export default async function PrivacyPage({ params }: { params: Promise<Params> }) {
  const { locale } = await params;
  if (!isSiteLocale(locale)) notFound();

  const updated = new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(UPDATED_AT));

  return (
    <>
      <PageHero
        eyebrow={`${pick(COPY.updated, locale)}: ${updated}`}
        title={pick(COPY.title, locale)}
        description={pick(COPY.heroDescription, locale)}
      />
      <section className="section-space">
        <div className="site-container">
          <div className="article-prose max-w-[68ch]">
            {SECTIONS.map((section) => (
              <section key={section.title.en}>
                <h2>{pick(section.title, locale)}</h2>
                {section.paragraphs?.map((text) => <p key={text.en}>{pick(text, locale)}</p>)}
                {section.points && (
                  <ul>
                    {section.points.map((text) => <li key={text.en}>{pick(text, locale)}</li>)}
                  </ul>
                )}
                {section.links && (
                  <ul>
                    {section.links.map((link) => (
                      <li key={link.href}>
                        <a href={link.href} target="_blank" rel="noopener noreferrer">
                          {pick(link.label, locale)}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
