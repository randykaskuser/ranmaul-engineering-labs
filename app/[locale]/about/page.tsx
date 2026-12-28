import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd, PERSON_SCHEMA_FULL } from "@/components/seo/json-ld";
import { PageHero } from "@/components/sections/page-hero";
import { createPageMetadata } from "@/lib/page-metadata";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, SITE_URL, isSiteLocale, pick, whatsappLink, type Localized } from "@/lib/site";

type Params = { locale: string };

type Section = {
  title: Localized;
  paragraphs: Localized[];
  link?: { label: Localized; section: "drone-portfolio" | "projects" | "fishkeeping" };
};

// Facts supplied by Randy on 2026-12-28 (city, years, certificate, fish setup).
const COPY = {
  title: { en: "About Randy Maulana", id: "Tentang Randy Maulana" },
  metaDescription: {
    en: "Randy Maulana is a QA engineer and certified drone pilot in Depok, Indonesia. He writes about test automation, FPV drones and predator fish.",
    id: "Randy Maulana adalah QA engineer dan pilot drone bersertifikat di Depok. Ia menulis tentang test automation, drone FPV, dan ikan predator.",
  },
  eyebrow: { en: "About", id: "Tentang" },
  heroTitle: { en: "Hi, I'm Randy Maulana.", id: "Halo, saya Randy Maulana." },
  heroDescription: {
    en: "I'm a QA engineer and drone pilot in Depok, Indonesia. I build test automation, fly drones for clients and for fun, and keep predator fish. I like finding out how things work, and why they break.",
    id: "Saya QA engineer dan pilot drone di Depok. Saya membangun test automation, menerbangkan drone untuk klien dan untuk hobi, dan memelihara ikan predator. Saya suka mencari tahu cara kerja sesuatu, dan kenapa bisa rusak.",
  },
  contactTitle: { en: "Contact", id: "Kontak" },
  contactBefore: { en: "Message me on Instagram at", id: "Kirim pesan lewat Instagram di" },
  contactMiddle: { en: "or", id: "atau" },
  contactWhatsapp: { en: "book a drone on WhatsApp", id: "pesan drone via WhatsApp" },
  whatsappMessage: {
    en: "Hi Randy, I found you on your About page.",
    id: "Halo Randy, saya menemukan kontakmu di halaman Tentang.",
  },
};

const SECTIONS: Section[] = [
  {
    title: { en: "QA engineering", id: "QA engineering" },
    paragraphs: [
      {
        en: "I have worked in software testing for 9 years. My main tool is Playwright. I also build tools for my own work, such as an AI assistant that searches internal docs and writes tickets in a fixed format.",
        id: "Saya sudah 9 tahun bekerja di bidang software testing. Alat utama saya Playwright. Saya juga membuat alat untuk pekerjaan sendiri, misalnya asisten AI yang mencari jawaban di dokumen internal dan menulis tiket dengan format tetap.",
      },
    ],
    link: { label: { en: "See my projects", id: "Lihat project saya" }, section: "projects" },
  },
  {
    title: { en: "Drone work", id: "Jasa drone" },
    paragraphs: [
      {
        en: "I have flown drones for 4 years. I shoot aerial photos and video across Jabodetabek with a DJI Air 3S and a DJI Neo 2, and I make aerial maps. I also fly and tune FPV drones.",
        id: "Saya sudah 4 tahun menerbangkan drone. Saya mengambil foto dan video udara di Jabodetabek dengan DJI Air 3S dan DJI Neo 2, dan membuat peta udara. Saya juga menerbangkan dan men-tuning drone FPV.",
      },
      {
        en: "I'm a certified drone pilot. My certificate comes from training center UASTC-001, approved by DKPPU, the directorate for airworthiness and aircraft operations at Indonesia's Ministry of Transportation.",
        id: "Saya pilot drone bersertifikat. Sertifikat saya berasal dari lembaga pelatihan UASTC-001 yang disahkan oleh DKPPU (Direktorat Kelaikudaraan dan Pengoperasian Pesawat Udara), Kementerian Perhubungan.",
      },
    ],
    link: { label: { en: "See drone services and prices", id: "Lihat jasa drone dan harga" }, section: "drone-portfolio" },
  },
  {
    title: { en: "Fishkeeping", id: "Ikan predator" },
    paragraphs: [
      {
        en: "I mostly keep predator fish, in a tarpaulin pond and a 120 cm tank with a sump filter. I write about water quality, filtration and feeding.",
        id: "Saya kebanyakan memelihara ikan predator, di kolam terpal dan akuarium 120 cm dengan filter sump. Saya menulis tentang kualitas air, filtrasi, dan pakan.",
      },
    ],
    link: { label: { en: "Read the fishkeeping articles", id: "Baca artikel ikan" }, section: "fishkeeping" },
  },
  {
    title: { en: "About this site", id: "Tentang situs ini" },
    paragraphs: [
      {
        en: "I write in English and Indonesian about testing, FPV, fishkeeping and the tools I use. If you find a mistake, tell me and I will correct it.",
        id: "Saya menulis dalam bahasa Indonesia dan Inggris tentang testing, FPV, ikan predator, dan alat yang saya pakai. Kalau kamu menemukan kesalahan, beri tahu saya dan akan saya perbaiki.",
      },
    ],
  },
];

export function generateStaticParams() {
  return [{ locale: "en" }, { locale: "id" }];
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { locale } = await params;
  return createPageMetadata(pick(COPY.title, locale), pick(COPY.metaDescription, locale), {
    path: `/${locale}/about`,
    locale,
    localizedPath: "/{locale}/about",
  });
}

export default async function AboutPage({ params }: { params: Promise<Params> }) {
  const { locale } = await params;
  if (!isSiteLocale(locale)) notFound();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ProfilePage",
          url: `${SITE_URL}/${locale}/about`,
          name: pick(COPY.title, locale),
          inLanguage: locale,
          mainEntity: PERSON_SCHEMA_FULL,
        }}
      />
      <PageHero eyebrow={pick(COPY.eyebrow, locale)} title={pick(COPY.heroTitle, locale)} description={pick(COPY.heroDescription, locale)} />
      <section className="section-space">
        <div className="site-container">
          <div className="article-prose max-w-[68ch]">
            {SECTIONS.map((section) => (
              <section key={section.title.en}>
                <h2>{pick(section.title, locale)}</h2>
                {section.paragraphs.map((text) => <p key={text.en}>{pick(text, locale)}</p>)}
                {section.link && (
                  <p>
                    <Link href={`/${locale}/${section.link.section}`}>{pick(section.link.label, locale)}</Link>
                  </p>
                )}
              </section>
            ))}
            <section>
              <h2>{pick(COPY.contactTitle, locale)}</h2>
              <p>
                {pick(COPY.contactBefore, locale)}{" "}
                <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">@{INSTAGRAM_HANDLE}</a>,{" "}
                {pick(COPY.contactMiddle, locale)}{" "}
                <a href={whatsappLink(pick(COPY.whatsappMessage, locale))} target="_blank" rel="noopener noreferrer">
                  {pick(COPY.contactWhatsapp, locale)}
                </a>
                .
              </p>
            </section>
          </div>
        </div>
      </section>
    </>
  );
}
