"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { PortfolioItem } from "@/lib/portfolio"

interface HeroSlideshowProps {
  featured: PortfolioItem[]
  heading: string
  tagline: string
  /** For example "From Rp650.000 per visit". */
  startPrice: string
  whatsapp: { href: string; label: string }
  prices: { href: string; label: string }
}

// Link colors are inline: the unlayered `a { color: inherit }` in globals.css beats Tailwind text utilities.
const BUTTON =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-white px-5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:px-8"
const ARROW =
  "flex h-11 w-11 items-center justify-center transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white"

export function HeroSlideshow({ featured, heading, tagline, startPrice, whatsapp, prices }: HeroSlideshowProps) {
  const [currentIndex, setCurrentIndex] = useState(0)

  useEffect(() => {
    if (featured.length <= 1) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % featured.length)
    }, 8000)
    return () => clearInterval(timer)
  }, [featured.length])

  const current = featured.at(currentIndex)

  const handlePrevious = () => {
    setCurrentIndex((prev) => (prev - 1 + featured.length) % featured.length)
  }

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % featured.length)
  }

  // Height is the screen minus the sticky header (h-16, md 4.25rem). It is a minimum, so
  // the hero grows on very small screens instead of letting the text and caption overlap.
  return (
    <div className="relative flex min-h-[calc(100svh_-_4rem)] w-full flex-col overflow-hidden bg-black text-white md:min-h-[calc(100svh_-_4.25rem)]">
      {current && (
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1, ease: "easeInOut" }}
            className="absolute inset-0"
          >
            {current.image && (
              <Image
                src={current.image}
                alt={current.title}
                fill
                className="object-cover"
                priority
                sizes="100vw"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/60 to-black/40" />
          </motion.div>
        </AnimatePresence>
      )}

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-6 text-center">
        <div className="max-w-4xl">
          <h1 className="text-3xl font-light leading-tight tracking-tight sm:text-5xl md:text-6xl">
            {heading}
          </h1>
          <p className="mt-3 text-sm text-neutral-200 sm:mt-6 sm:text-xl">{tagline}</p>
          <p className="mt-4 text-lg font-medium sm:mt-6 sm:text-xl">{startPrice}</p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 sm:mt-8">
            <a
              href={whatsapp.href}
              target="_blank"
              rel="noopener noreferrer"
              className={`${BUTTON} bg-white hover:bg-neutral-200`}
              style={{ color: "#000" }}
            >
              {whatsapp.label}
            </a>
            <a href={prices.href} className={`${BUTTON} hover:bg-white/20`}>
              {prices.label}
            </a>
          </div>
        </div>
      </div>

      {current && (
        <div className="relative z-10 flex items-end justify-between gap-4 px-6 pb-6 sm:px-12 sm:pb-12">
          {/* Fixed minimum height: captions of one or two lines must not move the text above. */}
          <div className="flex min-h-[4.5rem] min-w-0 flex-1 flex-col justify-end">
            <AnimatePresence initial={false} mode="wait">
              <motion.div
                key={currentIndex}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.5 }}
              >
                <h2 className="line-clamp-2 text-lg font-medium leading-6 tracking-tight sm:text-3xl sm:leading-9">
                  {current.title}
                </h2>
                {current.location && (
                  <p className="mt-1 truncate text-sm leading-5 text-neutral-300 sm:text-base">
                    {current.location}
                  </p>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="flex shrink-0 items-center gap-1 text-sm font-medium tracking-widest text-neutral-300 sm:gap-4">
            <button type="button" onClick={handlePrevious} className={ARROW} aria-label="Previous slide">
              <ChevronLeft className="h-6 w-6" />
            </button>
            <span className="shrink-0 whitespace-nowrap">
              {currentIndex + 1} / {featured.length}
            </span>
            <button type="button" onClick={handleNext} className={ARROW} aria-label="Next slide">
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
