import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Header, Reviews, Footer } from "./index";
import {
  heroCocoonImage,
  cocoonByCategory,
  cocoonInterleavedGallery,
  type CocoonCategory,
} from "@/data/cocoonAssets";
import {
  COCOON_PACKAGE_TABS,
  COCOON_HIGHLIGHT_VIDEOS,
  COCOON_FAQS,
  type PackageTabId,
} from "@/data/cocoonPackages";
import { HighlightVideos } from "@/components/HighlightVideos";
import { CocoonBuilder } from "@/components/CocoonBuilder";
import {
  AmbientToneCanvas,
  BrandMarqueeTicker,
  DesktopSectionDeck,
  KineticHeading,
  MagneticAnchor,
  RackFocus,
  SectionNavDots,
  SlidingPillTabs,
  useIsFinePointer,
  usePrefersReducedMotion,
} from "@/components/MotionPrimitives";

const cocoonSchema = {
  "@context": "https://schema.org",
  "@type": ["ProfessionalService", "LocalBusiness"],
  name: "Cocoon by The Crafters",
  description:
    "Serene maternity, newborn, baptism, holy communion, and birthday photography across Kerala, Chennai, Bangalore, Hyderabad & Mumbai.",
  image: "https://www.photocrafters.in/og-cocoon.jpg",
  "@id": "https://www.photocrafters.in/cocoon#service",
  url: "https://www.photocrafters.in/cocoon",
  telephone: "+916282075839",
  email: "philipjameskarikkathra@gmail.com",
  priceRange: "₹₹",
  parentOrganization: {
    "@type": "Organization",
    name: "The Photocrafters",
    url: "https://www.photocrafters.in/",
  },
  address: {
    "@type": "PostalAddress",
    streetAddress: "Kainakary",
    addressLocality: "Alappuzha",
    addressRegion: "Kerala",
    addressCountry: "IN",
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: "9.4981",
    longitude: "76.3388",
  },
  areaServed: [
    { "@type": "AdministrativeArea", name: "Kerala" },
    { "@type": "City", name: "Chennai" },
    { "@type": "City", name: "Bangalore" },
    { "@type": "City", name: "Hyderabad" },
    { "@type": "City", name: "Mumbai" },
  ],
  sameAs: [
    "https://www.instagram.com/thecocoo.n/",
    "https://www.instagram.com/the.photocrafters",
    "https://www.youtube.com/@the.photocrafter",
  ],
};

const cocoonFaqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: COCOON_FAQS.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: faq.answer,
    },
  })),
};

const TAB_QUERY_MAP: Record<string, PackageTabId> = {
  maternity: "Maternity",
  newborn: "Newborn",
  baptism: "Baptism",
  communion: "Holy Communion",
  "holy-communion": "Holy Communion",
  birthday: "Birthday",
  combos: "Milestone Combos",
  "milestone-combos": "Milestone Combos",
};

export const Route = createFileRoute("/cocoon")({
  validateSearch: (search: Record<string, unknown>): { tab?: string } => ({
    tab: typeof search.tab === "string" ? search.tab : undefined,
  }),
  head: () => ({
    meta: [
      {
        title:
          "Cocoon by The Crafters | Newborn, Maternity, Baptism & Holy Communion Photography",
      },
      {
        name: "description",
        content:
          "Serene maternity, newborn, baptism, holy communion, and birthday photography across Kerala, Chennai, Bangalore, Hyderabad & Mumbai.",
      },
      {
        property: "og:title",
        content:
          "Cocoon by The Crafters | Newborn, Maternity, Baptism & Holy Communion Photography",
      },
      {
        property: "og:description",
        content:
          "Serene maternity, newborn, baptism, holy communion, and birthday photography across Kerala, Chennai, Bangalore, Hyderabad & Mumbai.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.photocrafters.in/cocoon" },
      { property: "og:image", content: "https://www.photocrafters.in/og-cocoon.jpg" },
      {
        property: "og:image:secure_url",
        content: "https://www.photocrafters.in/og-cocoon.jpg",
      },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "twitter:title",
        content:
          "Cocoon by The Crafters | Newborn, Maternity, Baptism & Holy Communion Photography",
      },
      {
        name: "twitter:description",
        content:
          "Serene maternity, newborn, baptism, holy communion, and birthday photography across Kerala, Chennai, Bangalore, Hyderabad & Mumbai.",
      },
      {
        name: "twitter:image",
        content: "https://www.photocrafters.in/og-cocoon.jpg",
      },
    ],
    links: [{ rel: "canonical", href: "https://www.photocrafters.in/cocoon" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(cocoonSchema),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify(cocoonFaqSchema),
      },
    ],
  }),
  component: CocoonPage,
});

/* ---------- Hero ---------- */
function CocoonHero({
  onJumpToCategory,
}: {
  onJumpToCategory: (tab: PackageTabId) => void;
}) {
  const heroTextRef = useRef<HTMLDivElement>(null);
  const heroImgRef = useRef<HTMLImageElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const isFinePointer = useIsFinePointer();

  useEffect(() => {
    if (reducedMotion || !isFinePointer) return;
    let rafId = 0;

    const update = () => {
      rafId = 0;
      if (window.innerWidth < 1024) {
        if (heroTextRef.current) {
          heroTextRef.current.style.opacity = "";
          heroTextRef.current.style.transform = "";
        }
        if (heroImgRef.current) {
          heroImgRef.current.style.transform = "";
        }
        return;
      }
      const p = Math.max(0, Math.min(1, window.scrollY / 520));
      if (heroTextRef.current) {
        heroTextRef.current.style.opacity = (1 - p * 0.85).toFixed(3);
        heroTextRef.current.style.transform = `translate3d(0, ${(-28 * p).toFixed(1)}px, 0)`;
      }
      if (heroImgRef.current) {
        const scale = (1 + p * 0.03).toFixed(4);
        const ty = (14 * p).toFixed(1);
        heroImgRef.current.style.transform = `translate3d(0, ${ty}px, 0) scale(${scale})`;
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [isFinePointer, reducedMotion]);

  return (
    <section
      id="home"
      className="relative w-full overflow-hidden bg-[#faf8f5] lg:flex lg:min-h-[calc(100vh-72px)] lg:items-center"
    >
      {/* Desktop full-bleed hero image (zero vertical seam) */}
      {heroCocoonImage && (
        <img
          ref={heroImgRef}
          src={heroCocoonImage}
          alt="Newborn baby wrapped in olive knit blanket with white roses and bunny — Cocoon by The Crafters"
          className="pointer-events-none hidden will-change-transform lg:block lg:absolute lg:inset-0 lg:h-full lg:w-full lg:object-cover lg:object-right"
          decoding="async"
        />
      )}

      {/* Seamless 4-stop left-to-right gradient mask melting ivory into photo */}
      <div className="pointer-events-none absolute inset-0 hidden bg-[linear-gradient(to_right,#faf8f5_0%,rgba(250,248,245,0.95)_30%,rgba(250,248,245,0.6)_42%,transparent_55%)] lg:block" />

      {/* Mobile (< lg): hero image rendered first at top with smooth bottom ivory fade */}
      {heroCocoonImage && (
        <div className="relative w-full lg:hidden">
          <img
            src={heroCocoonImage}
            alt="Newborn baby wrapped in olive knit blanket with white roses and bunny — Cocoon by The Crafters"
            className="block aspect-[4/3] w-full object-cover object-[70%_center]"
            decoding="async"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#faf8f5] via-[#faf8f5]/85 via-25% to-transparent" />
        </div>
      )}

      <div
        ref={heroTextRef}
        className="relative z-10 -mt-6 w-full px-5 pb-10 will-change-[transform,opacity] lg:mt-0 lg:px-12 lg:py-12"
      >
        <div className="max-w-xl lg:max-w-[44%]">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#c5b49b]/60 bg-white px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#3f5246] shadow-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-[#3f5246]" />
            COCOON BY THE CRAFTERS
          </span>

          <h1 className="mt-4 font-display text-3xl leading-[1.12] font-semibold text-[#2c3530] sm:text-4xl lg:text-[42px]">
            Maternity, Newborn, Baptism, Holy Communion &amp; Birthday
          </h1>

          <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#2c3530]/85 sm:text-base">
            Serene, heartfelt storytelling for every chapter of your growing family — from the quiet
            glow of motherhood to your child&apos;s first steps and sacred celebrations.
          </p>

          <p className="mt-2 max-w-lg text-xs font-medium text-[#5f7367] sm:text-sm">
            Crafted by The Photocrafters across Kerala, Chennai, Bangalore, Hyderabad, and Mumbai.
          </p>

          {/* 6 Quick-Jump Pills */}
          <div className="mt-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5f7367]">
              Jump to milestone packages
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {COCOON_PACKAGE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onJumpToCategory(tab.id)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#3f5246]/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#2c3530] shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#3f5246] hover:bg-[#eef2ef] hover:text-[#3f5246]"
                >
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span className="rounded-full bg-[#c5b49b]/35 px-2 py-0.5 text-[10px] font-semibold text-[#2c3530]">
                      {tab.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <MagneticAnchor
              href="#builder"
              className="rounded-2xl bg-[#3f5246] px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#3f5246]/20 transition-transform hover:scale-[1.02]"
            >
              Build Your Custom Package →
            </MagneticAnchor>
            <MagneticAnchor
              href="#packages"
              className="rounded-2xl border border-[#3f5246]/25 bg-white px-6 py-3.5 text-sm font-semibold text-[#3f5246] transition-colors hover:bg-[#eef2ef]"
            >
              View Milestone Packages
            </MagneticAnchor>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Tabbed Standard Packages ---------- */
function CocoonPackages({
  activeTab,
  onTabChange,
}: {
  activeTab: PackageTabId;
  onTabChange: (tab: PackageTabId) => void;
}) {
  const current =
    COCOON_PACKAGE_TABS.find((t) => t.id === activeTab) ??
    COCOON_PACKAGE_TABS[0];
  const gridColsClass =
    current.packages.length === 4
      ? "md:grid-cols-2 xl:grid-cols-4"
      : "md:grid-cols-3";

  const defaultIndex = useMemo(() => {
    const popularIdx = current.packages.findIndex(
      (p) =>
        p.featured ||
        p.badge?.toLowerCase().includes("popular") ||
        p.badge?.toLowerCase().includes("best"),
    );
    if (popularIdx !== -1) return popularIdx;
    return current.packages.length >= 3 ? 1 : 0;
  }, [current]);

  const [activeIndex, setActiveIndex] = useState(defaultIndex);
  const carouselRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);

  const scrollToCard = (index: number, behavior: ScrollBehavior = "smooth") => {
    const container = carouselRef.current;
    const card = cardRefs.current[index];
    if (!container || !card) return;
    const targetLeft = Math.max(
      0,
      card.offsetLeft - (container.clientWidth - card.offsetWidth) / 2,
    );
    if (behavior === "auto") {
      container.scrollLeft = targetLeft;
    } else {
      container.scrollTo({ left: targetLeft, behavior });
    }
  };

  useEffect(() => {
    cardRefs.current = cardRefs.current.slice(0, current.packages.length);
    setActiveIndex(defaultIndex);
    scrollToCard(defaultIndex, "auto");
    const frameId = requestAnimationFrame(() => {
      scrollToCard(defaultIndex, "auto");
    });
    return () => cancelAnimationFrame(frameId);
  }, [activeTab, defaultIndex, current.packages.length]);

  const handleCarouselScroll = () => {
    const container = carouselRef.current;
    if (!container) return;
    const viewportCenter = container.scrollLeft + container.clientWidth / 2;
    let closestIdx = 0;
    let closestDist = Number.POSITIVE_INFINITY;

    cardRefs.current.slice(0, current.packages.length).forEach((card, idx) => {
      if (!card) return;
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      const dist = Math.abs(viewportCenter - cardCenter);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });

    if (closestIdx !== activeIndex) {
      setActiveIndex(closestIdx);
    }
  };

  const renderPackageCard = (
    pkg: (typeof current.packages)[number],
    idx: number,
    isMobileCarousel: boolean,
  ) => {
    const isCenter = idx === activeIndex;
    return (
      <article
        key={`${isMobileCarousel ? "mobile" : "desktop"}-${current.id}-${pkg.name}`}
        ref={
          isMobileCarousel
            ? (el) => {
                cardRefs.current[idx] = el;
              }
            : undefined
        }
        className={`relative flex flex-col rounded-3xl border ${
          isMobileCarousel
            ? `p-5 w-[78%] shrink-0 snap-center sm:w-[72%] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isCenter
                  ? "z-10 scale-100 opacity-100 shadow-[0_20px_50px_rgba(63,82,70,0.14)]"
                  : "z-0 scale-[0.9] opacity-65 shadow-xs"
              }`
            : "p-6 sm:p-7 transition-all hover:-translate-y-1 hover:shadow-xl"
        } ${
          pkg.featured
            ? "border-[#3f5246] bg-[#3f5246] text-white shadow-lg shadow-[#3f5246]/20"
            : "border-[#3f5246]/15 bg-white text-[#2c3530]"
        }`}
      >
        {pkg.badge && (
          <span
            className={`absolute -top-3 right-6 z-20 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-widest ${
              pkg.featured
                ? "bg-[#c5b49b] text-[#2c3530]"
                : "border border-[#c5b49b]/60 bg-[#faf8f5] text-[#3f5246]"
            }`}
          >
            {pkg.badge}
          </span>
        )}

        <h3
          className={`font-display font-semibold ${
            isMobileCarousel ? "mb-1 text-lg" : "text-xl"
          } ${pkg.featured ? "text-white" : "text-[#2c3530]"}`}
        >
          {pkg.name}
        </h3>

        <div className={isMobileCarousel ? "mb-3" : "mt-4 sm:mt-5"}>
          <div
            className={`font-display text-2xl font-semibold sm:text-3xl ${
              pkg.featured ? "text-white" : "text-[#3f5246]"
            }`}
          >
            {pkg.price}
          </div>
        </div>

        <div
          className={`h-px w-full ${
            isMobileCarousel ? "my-3" : "my-5 sm:my-6"
          } ${pkg.featured ? "bg-white/20" : "bg-[#3f5246]/10"}`}
        />

        <div className={isMobileCarousel ? "mb-4" : "mb-6"}>
          <PackageBlock
            label="Coverage"
            items={pkg.coverage}
            inverted={pkg.featured}
            compact={isMobileCarousel}
          />
          <PackageBlock
            label="Deliverables"
            items={pkg.deliverables}
            inverted={pkg.featured}
            compact={isMobileCarousel}
          />
          <PackageBlock
            label="Complimentary"
            items={pkg.complimentary}
            inverted={pkg.featured}
            compact={isMobileCarousel}
          />

          {pkg.footerNote && (
            <p
              className={`${
                isMobileCarousel
                  ? "mt-3 rounded-xl px-3 py-2 text-[11px] leading-snug"
                  : "mt-5 rounded-2xl px-3.5 py-2.5 text-[11px] leading-relaxed"
              } ${
                pkg.featured
                  ? "bg-white/10 text-white/85"
                  : "bg-[#faf8f5] text-[#5f7367]"
              }`}
            >
              {pkg.footerNote}
            </p>
          )}
        </div>

        <MagneticAnchor
          href={`https://wa.me/916282075839?text=${encodeURIComponent(
            `Hello Cocoon by The Crafters! I am interested in the ${current.label} — ${pkg.name} package priced at ${pkg.price}. Can we discuss availability and details?`,
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          className={`mt-auto w-full rounded-2xl px-5 text-center text-sm font-semibold transition-colors ${
            isMobileCarousel ? "py-2.5" : "py-3"
          } ${
            pkg.featured
              ? "bg-white text-[#3f5246] hover:bg-[#faf8f5]"
              : "border border-[#3f5246]/25 bg-[#faf8f5] text-[#3f5246] hover:bg-[#eef2ef]"
          }`}
        >
          Enquire →
        </MagneticAnchor>
      </article>
    );
  };

  return (
    <section id="packages" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:py-32">
      <KineticHeading className="mx-auto max-w-2xl text-center">
        <span className="text-xs font-medium uppercase tracking-[0.22em] text-[#5f7367]">
          Curated collections
        </span>
        <h2 className="mt-3 font-display text-3xl font-semibold text-[#2c3530] sm:mt-4 sm:text-4xl lg:text-5xl">
          Milestone photography packages
        </h2>
        <p className="mt-3 text-sm text-[#2c3530]/70 sm:mt-4 sm:text-base">
          Select a milestone below to explore transparent collections, or design your own multi-milestone bundle.
        </p>
      </KineticHeading>

      {/* 6 Clean Sliding-Pill Tabs */}
      <SlidingPillTabs
        tabs={COCOON_PACKAGE_TABS.map((tab) => ({
          id: tab.id,
          label: tab.label,
          badge: tab.badge,
        }))}
        activeId={activeTab}
        onChange={(id) => onTabChange(id as PackageTabId)}
        className="mt-8 flex flex-wrap justify-center gap-2 sm:mt-12 sm:gap-2.5"
      />

      <p className="mt-4 text-center text-xs text-[#5f7367] sm:mt-5 sm:text-sm">
        {current.subtitle}
      </p>

      {/* Mobile (< md): Center-Focus Carousel with Blurred Side Peeks & Pagination Dots */}
      <div className="mt-5 -mx-4 md:hidden">
        <div
          ref={carouselRef}
          onScroll={handleCarouselScroll}
          className="no-scrollbar relative flex snap-x snap-mandatory gap-4 overflow-x-auto px-[11%] pt-6 pb-6 sm:px-[14%]"
        >
          {current.packages.map((pkg, idx) =>
            renderPackageCard(pkg, idx, true),
          )}
        </div>

        {/* Dynamic Pagination Dots */}
        <div className="mt-3 flex items-center justify-center gap-2">
          {current.packages.map((pkg, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={`dot-${current.id}-${pkg.name}`}
                type="button"
                aria-label={`View ${pkg.name} package`}
                onClick={() => {
                  setActiveIndex(idx);
                  scrollToCard(idx, "smooth");
                }}
                className={`h-2 cursor-pointer rounded-full transition-all duration-300 ${
                  isActive ? "w-6 bg-[#3f5246]" : "w-2 bg-[#3f5246]/25"
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Desktop (md+): Standard Multi-Column Grid */}
      <DesktopSectionDeck className="mt-10 hidden md:block">
        <div className={`grid gap-6 ${gridColsClass}`}>
          {current.packages.map((pkg, idx) =>
            renderPackageCard(pkg, idx, false),
          )}
        </div>
      </DesktopSectionDeck>
    </section>
  );
}

function PackageBlock({
  label,
  items,
  inverted,
  compact,
}: {
  label: string;
  items: string[];
  inverted?: boolean;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "mt-2.5" : "mt-4"}>
      <div
        className={`text-[10px] font-semibold uppercase tracking-[0.18em] ${
          inverted ? "text-white/65" : "text-[#5f7367]"
        }`}
      >
        {label}
      </div>
      <ul className={`${compact ? "mt-1" : "mt-2"} space-y-1.5`}>
        {items.map((item) => (
          <li
            key={item}
            className={`flex gap-2 ${
              compact ? "text-[13px] leading-snug" : "text-xs leading-relaxed"
            } ${inverted ? "text-white/90" : "text-[#2c3530]/80"}`}
          >
            <span className={inverted ? "text-[#c5b49b]" : "text-[#3f5246]"}>
              ◆
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Mixed Filterable Gallery (47 Photos) ---------- */
type GalleryFilter = "All" | CocoonCategory;

const GALLERY_FILTERS: GalleryFilter[] = [
  "All",
  "Maternity",
  "Newborn",
  "Baptism",
  "Holy Communion",
  "Birthday",
];

function CocoonGallery() {
  const [filter, setFilter] = useState<GalleryFilter>("All");
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const galleryRef = useRef<HTMLElement>(null);
  const [numCols, setNumCols] = useState(2);

  const displayedImages =
    filter === "All" ? cocoonInterleavedGallery : cocoonByCategory[filter];

  const handleFilterChange = (next: GalleryFilter) => {
    setFilter(next);
    setCurrentIndex(null);
  };

  const handleNext = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setCurrentIndex((prev) =>
      prev !== null ? (prev + 1) % displayedImages.length : null,
    );
  };

  const handlePrev = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setCurrentIndex((prev) =>
      prev !== null
        ? (prev - 1 + displayedImages.length) % displayedImages.length
        : null,
    );
  };

  const handleViewLess = () => {
    setIsExpanded(false);
    galleryRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    const updateCols = () => {
      if (window.innerWidth >= 1024) {
        setNumCols(4);
      } else if (window.innerWidth >= 768) {
        setNumCols(3);
      } else {
        setNumCols(2);
      }
    };
    updateCols();
    window.addEventListener("resize", updateCols);
    return () => window.removeEventListener("resize", updateCols);
  }, []);

  useEffect(() => {
    if (currentIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCurrentIndex(null);
      } else if (e.key === "ArrowRight") {
        setCurrentIndex((prev) =>
          prev !== null ? (prev + 1) % displayedImages.length : null,
        );
      } else if (e.key === "ArrowLeft") {
        setCurrentIndex((prev) =>
          prev !== null
            ? (prev - 1 + displayedImages.length) % displayedImages.length
            : null,
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentIndex, displayedImages.length]);

  const isMobileCols = numCols === 2;
  const visibleImages =
    !isExpanded && isMobileCols ? displayedImages.slice(0, 4) : displayedImages;

  const columns: ((typeof displayedImages)[number] & {
    originalIndex: number;
  })[][] = Array.from({ length: numCols }, () => []);

  visibleImages.forEach((item, i) => {
    columns[i % numCols].push({ ...item, originalIndex: i });
  });

  const shouldCollapse =
    !isExpanded &&
    (isMobileCols ? displayedImages.length > 4 : displayedImages.length > 6);

  return (
    <section
      ref={galleryRef}
      id="gallery"
      className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:py-32"
    >
      <KineticHeading className="mx-auto max-w-2xl text-center">
        <span className="text-xs font-medium uppercase tracking-[0.22em] text-[#5f7367]">
          Selected work
        </span>
        <h2 className="mt-3 font-display text-3xl font-semibold text-[#2c3530] sm:mt-4 sm:text-4xl lg:text-5xl">
          Little milestones, treasured forever.
        </h2>
      </KineticHeading>

      {/* Category Filter Sliding Pills */}
      <SlidingPillTabs
        tabs={GALLERY_FILTERS.map((cat) => ({ id: cat, label: cat }))}
        activeId={filter}
        onChange={(cat) => handleFilterChange(cat as "All" | CocoonCategory)}
        className="mt-8 flex flex-wrap justify-center gap-2 sm:mt-10"
      />

      {/* Wrapper ensures overflow-hidden when collapsed and flush bottom-0 fade */}
      <div
        className={`mt-8 sm:mt-12 ${
          shouldCollapse
            ? "relative overflow-hidden md:max-h-[800px] lg:max-h-[1000px]"
            : "relative h-auto overflow-hidden"
        }`}
      >
        <div className="grid grid-cols-2 items-start gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {columns.map((col, colIdx) => (
            <div key={colIdx} className="flex flex-col gap-3 sm:gap-5">
              {col.map(({ id, img, alt, aspect, originalIndex }) => (
                <RackFocus key={`${filter}-${id}`} delayMs={(originalIndex % 4) * 55}>
                  <button
                    type="button"
                    data-view-cursor="true"
                    onClick={() => setCurrentIndex(originalIndex)}
                    className={`group block w-full cursor-pointer overflow-hidden rounded-2xl bg-[#eef2ef] transition-transform duration-300 active:scale-[0.98] sm:rounded-3xl ${
                      !isExpanded && isMobileCols ? "aspect-square" : aspect
                    }`}
                    aria-label={alt}
                  >
                    <img
                      src={img}
                      alt={alt}
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                </RackFocus>
              ))}
            </div>
          ))}
        </div>

        {shouldCollapse && (
          <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-10 flex h-28 flex-col items-center justify-end bg-gradient-to-t from-[#faf8f5] via-[#faf8f5]/95 via-55% to-transparent pb-4 md:h-44 md:pb-6">
            <button
              type="button"
              onClick={() => setIsExpanded(true)}
              className="cursor-pointer rounded-full bg-[#3f5246] px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#3f5246]/20 transition-transform hover:scale-105 active:scale-95"
            >
              View More Gallery
            </button>
          </div>
        )}

        {isExpanded &&
          (isMobileCols
            ? displayedImages.length > 4
            : displayedImages.length > 6) && (
            <div className="mt-8 flex justify-center pb-4">
              <button
                type="button"
                onClick={handleViewLess}
                className="cursor-pointer rounded-full bg-[#3f5246] px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#3f5246]/20 transition-transform hover:scale-105 active:scale-95"
              >
                View Less ↑
              </button>
            </div>
          )}
      </div>

      {/* Lightbox */}
      {currentIndex !== null && displayedImages[currentIndex] && (
        <div
          onClick={() => setCurrentIndex(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-6 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setCurrentIndex(null);
            }}
            className="absolute top-4 right-4 z-[110] flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/10 text-white shadow-lg backdrop-blur-md transition-all hover:scale-105 hover:bg-white/20 active:scale-95 md:top-6 md:right-6 md:h-12 md:w-12"
            aria-label="Close lightbox"
          >
            <span className="text-xl">✕</span>
          </button>

          <button
            type="button"
            onClick={handlePrev}
            className="absolute left-4 z-[110] flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/10 text-white shadow-lg backdrop-blur-md transition-all hover:scale-105 hover:bg-white/20 active:scale-95 md:left-6 md:h-14 md:w-14"
            aria-label="Previous photo"
          >
            <svg
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[85vh] w-full max-w-4xl items-center justify-center"
          >
            <img
              src={displayedImages[currentIndex].img}
              alt={displayedImages[currentIndex].alt}
              className="max-h-[85vh] w-full select-none rounded-3xl object-contain shadow-2xl"
              loading="lazy"
              decoding="async"
            />
          </div>

          <button
            type="button"
            onClick={handleNext}
            className="absolute right-4 z-[110] flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/10 text-white shadow-lg backdrop-blur-md transition-all hover:scale-105 hover:bg-white/20 active:scale-95 md:right-6 md:h-14 md:w-14"
            aria-label="Next photo"
          >
            <svg
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      )}
    </section>
  );
}

/* ---------- Milestone FAQs ---------- */
function MilestoneFaqs() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faqs" className="bg-[#eef2ef]/55 py-24 sm:py-32">
      <div className="mx-auto max-w-4xl px-6">
        <KineticHeading className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-medium uppercase tracking-[0.22em] text-[#5f7367]">
            Helpful details
          </span>
          <h2 className="mt-4 font-display text-4xl font-semibold text-[#2c3530] sm:text-5xl">
            Milestone session FAQs
          </h2>
          <p className="mt-4 text-[#2c3530]/70">
            Everything parents ask before booking Maternity, Newborn, Baptism, Communion, and Birthday sessions.
          </p>
        </KineticHeading>

        <div className="mt-12 space-y-3">
          {COCOON_FAQS.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={faq.question}
                className="overflow-hidden rounded-3xl border border-[#3f5246]/12 bg-white transition-shadow hover:shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-5 text-left"
                >
                  <span className="font-display text-base font-semibold text-[#2c3530] sm:text-lg">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[#3f5246] transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-[#3f5246]/8 px-6 pt-4 pb-6 text-sm leading-relaxed text-[#2c3530]/75">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const COCOON_SECTIONS = [
  { id: "home", label: "Home" },
  { id: "packages", label: "Packages" },
  { id: "builder", label: "Calculator" },
  { id: "gallery", label: "Gallery" },
  { id: "films", label: "Films" },
  { id: "reviews", label: "Reviews" },
  { id: "faqs", label: "FAQs" },
  { id: "contact", label: "Contact" },
];

/* ---------- Page ---------- */
function CocoonPage() {
  const { tab } = Route.useSearch();
  const mappedTab = tab ? TAB_QUERY_MAP[tab.toLowerCase()] : undefined;
  const [activePackageTab, setActivePackageTab] = useState<PackageTabId>(
    mappedTab ?? "Maternity",
  );

  useEffect(() => {
    if (mappedTab) {
      setActivePackageTab(mappedTab);
      const el = document.getElementById("packages");
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
      }
    }
  }, [mappedTab]);

  const handleJumpToCategory = (tab: PackageTabId) => {
    setActivePackageTab(tab);
    const el = document.getElementById("packages");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div
      className="relative min-h-screen w-full max-w-[100vw] overflow-x-clip text-[#2c3530]"
      style={
        {
          "--olive": "#3f5246",
          "--olive-soft": "#5f7367",
          "--olive-tint": "#eef2ef",
        } as React.CSSProperties
      }
    >
      <AmbientToneCanvas stops={["#faf8f5", "#f3f5f1", "#eef2ef"]} />
      <Header variant="cocoon" />
      <SectionNavDots sections={COCOON_SECTIONS} />
      <main>
        <CocoonHero onJumpToCategory={handleJumpToCategory} />
        <BrandMarqueeTicker variant="cocoon" />
        <CocoonPackages
          activeTab={activePackageTab}
          onTabChange={setActivePackageTab}
        />
        <CocoonBuilder />
        <CocoonGallery />
        <HighlightVideos videos={COCOON_HIGHLIGHT_VIDEOS} />
        <Reviews variant="cocoon" />
        <MilestoneFaqs />
      </main>
      <Footer variant="cocoon" />
    </div>
  );
}
