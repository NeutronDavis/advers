"use client";

import React, { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Megaphone, Sparkles } from "lucide-react";
import type { AdversPostView } from "@/server/data/posts";
import { ADVERS_LAUNCH_VIDEO_URL } from "@/lib/advers-posts";
import AdversPostRequestModal from "@/components/portal/AdversPostRequestModal";

interface Slide {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string | null;
  mediaType: string;
  isIntro: boolean;
}

const INTRO_SLIDE: Slide = {
  id: "advers-posts-intro",
  eyebrow: "Advers Posts",
  title: "Advertise Smarter. Reach Bigger.",
  body: "Promote your business, products and services inside the Advers app.",
  ctaLabel: "Request to Advertise",
  ctaHref: "/portal/explore",
  imageUrl: ADVERS_LAUNCH_VIDEO_URL,
  mediaType: "VIDEO",
  isIntro: true,
};

function postHref(post: AdversPostView): string {
  return post.ctaUrl || "/portal/explore";
}

function isExternal(href: string): boolean {
  return /^(https?:\/\/|mailto:|tel:)/i.test(href);
}

function SlideCta({
  href,
  label,
  className,
}: {
  href: string;
  label: string;
  className: string;
}) {
  if (isExternal(href)) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {label}
        <ArrowRight className="w-3.5 h-3.5" />
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {label}
      <ArrowRight className="w-3.5 h-3.5" />
    </Link>
  );
}

export default function PromoCarousel({ posts }: { posts: AdversPostView[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [requestOpen, setRequestOpen] = useState(false);

  const slides: Slide[] = [
    INTRO_SLIDE,
    ...posts.slice(0, 6).map((post) => ({
      id: post.id,
      eyebrow: post.sponsorName || post.category || "Advers Posts",
      title: post.title,
      body: post.body,
      ctaLabel: post.ctaLabel || "Learn more",
      ctaHref: postHref(post),
      imageUrl: post.imageUrl,
      mediaType: post.mediaType || "IMAGE",
      isIntro: false,
    })),
  ];

  const handleScroll = useCallback(() => {
    const node = scrollRef.current;
    if (!node) return;
    const width = node.clientWidth;
    if (width === 0) return;
    const next = Math.round(node.scrollLeft / width);
    setActiveIndex(Math.max(0, Math.min(next, slides.length - 1)));
  }, [slides.length]);

  const goTo = (index: number) => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTo({ left: index * node.clientWidth, behavior: "smooth" });
    setActiveIndex(index);
  };

  return (
    <>
    <section
      aria-roledescription="carousel"
      aria-label="Advers Posts promotions"
      className="space-y-2.5"
    >
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="carousel w-full rounded-3xl overflow-x-auto"
      >
        {slides.map((slide, index) => (
          <div
            key={slide.id}
            className="carousel-item w-full"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${slides.length}`}
          >
            <div className="relative h-44 sm:h-52 w-full overflow-hidden rounded-3xl bg-[var(--advers-orange)] text-[var(--color-primary-content)]">
              {slide.imageUrl ? (
                slide.mediaType === "VIDEO" ? (
                  <video
                    src={slide.imageUrl}
                    autoPlay
                    muted
                    loop
                    playsInline
                    controls
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={slide.imageUrl}
                    alt=""
                    aria-hidden
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                )
              ) : (
                <>
                  {/* TODO: replace with approved Advers Posts artwork when supplied. */}
                  <div className="absolute -right-8 -top-10 h-40 w-40 rounded-full border border-[var(--color-primary-content)]/20" />
                  <div className="absolute -right-2 -bottom-14 h-44 w-44 rounded-full bg-[var(--color-primary-content)]/10" />
                  <Megaphone
                    aria-hidden
                    className="absolute right-5 bottom-5 h-20 w-20 text-[var(--color-primary-content)]/20"
                  />
                </>
              )}
              <div className="absolute inset-0 pointer-events-none bg-gradient-to-r from-[var(--advers-navy)]/35 via-[var(--advers-navy)]/15 to-transparent" />

              <div className="relative z-10 flex h-full flex-col justify-between p-5 sm:p-6 pointer-events-none">
                <div className="space-y-1.5 max-w-[78%]">
                  <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-[var(--color-primary-content)]/85">
                    {slide.isIntro ? (
                      <Sparkles className="w-3 h-3" aria-hidden />
                    ) : (
                      <Megaphone className="w-3 h-3" aria-hidden />
                    )}
                    {slide.eyebrow}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-extrabold leading-tight tracking-tight">
                    {slide.title}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-[var(--color-primary-content)]/85 leading-relaxed line-clamp-2">
                    {slide.body}
                  </p>
                </div>

                {slide.isIntro ? (
                  <button
                    type="button"
                    onClick={() => setRequestOpen(true)}
                    className="btn btn-xs sm:btn-sm w-fit rounded-xl border-none bg-[var(--color-primary-content)] text-[var(--advers-orange)] hover:bg-[var(--color-primary-content)]/90 font-bold gap-1.5 pointer-events-auto"
                  >
                    {slide.ctaLabel}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <SlideCta
                    href={slide.ctaHref}
                    label={slide.ctaLabel}
                    className="btn btn-xs sm:btn-sm w-fit rounded-xl border-none bg-[var(--color-primary-content)] text-[var(--advers-orange)] hover:bg-[var(--color-primary-content)]/90 font-bold gap-1.5 pointer-events-auto"
                  />
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {slides.length > 1 && (
        <div className="flex items-center justify-center gap-1.5">
          {slides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => goTo(index)}
              aria-label={`Show slide ${index + 1}: ${slide.title}`}
              aria-current={index === activeIndex ? "true" : undefined}
              className={`h-1.5 rounded-full transition-all ${
                index === activeIndex
                  ? "w-5 bg-[var(--advers-orange)]"
                  : "w-1.5 bg-[var(--border-default)] hover:bg-[var(--text-muted)]"
              }`}
            />
          ))}
        </div>
      )}
    </section>
    <AdversPostRequestModal
      open={requestOpen}
      onClose={() => setRequestOpen(false)}
    />
    </>
  );
}
