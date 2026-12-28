import { PageHero } from "@/components/sections/page-hero";
import { createPageMetadata } from "@/lib/page-metadata";

export const metadata = createPageMetadata(
  "About",
  "Background, engineering philosophy, and creator-operator direction behind Engineering Labs.",
  // noindex until the page has real About text.
  { path: "/about", noindex: true },
);

export default function AboutPage() {
  return (
    <PageHero
      eyebrow="About"
      title="Creator-engineer profile with systems-first thinking"
      description="I'm a QA Engineer who enjoys building automation, flying FPV drones, and maintaining predator fish aquariums."
    />
  );
}
