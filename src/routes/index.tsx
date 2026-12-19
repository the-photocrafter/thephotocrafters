import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Lock, Play } from "lucide-react";
import {
  CountUpNumber,
  KineticHeading,
  MagneticAnchor,
  RackFocus,
  SectionNavDots,
} from "@/components/MotionPrimitives";
import { getCachedGoogleReviews } from "@/lib/reviewsServerFns";
import logoAsset from "@/assets/logo.png";
import cocoonLogoAsset from "@/assets/cocoon/cocoon-logo.png";
import { cocoonByCategory } from "@/data/cocoonAssets";
import g1 from "@/assets/gallery/1.jpg";
import g2 from "@/assets/gallery/2 (1).jpg";
import g3 from "@/assets/gallery/2 (3).jpg";
import g4 from "@/assets/gallery/2 (4).jpg";
import g5 from "@/assets/gallery/2 (5).jpg";
import g6 from "@/assets/gallery/2 (6).jpg";
import g7 from "@/assets/gallery/2 (7).jpg";
import g8 from "@/assets/gallery/2 (8).jpg";
import g9 from "@/assets/gallery/3 (2).jpg";
import g10 from "@/assets/gallery/3 (3).jpg";
import g11 from "@/assets/gallery/3 (4).jpg";
import g12 from "@/assets/gallery/3.JPG";
import g13 from "@/assets/gallery/4 (1).jpg";
import g14 from "@/assets/gallery/4 (2).jpg";
import g15 from "@/assets/gallery/4 (3).jpg";
import g16 from "@/assets/gallery/4 (4).jpg";
import g17 from "@/assets/gallery/4 (5).jpg";
import g18 from "@/assets/gallery/DSC_0483.jpg";
import g19 from "@/assets/gallery/DSC_0938.jpg";
import g20 from "@/assets/gallery/DSC_1023.jpg";
import g21 from "@/assets/gallery/DSC_1215.jpg";
import g22 from "@/assets/gallery/DSC_1847.JPG.jpg";
import g23 from "@/assets/gallery/DSC_4168.jpg";
import g24 from "@/assets/gallery/DSC_4739.jpg";
import g25 from "@/assets/gallery/DSC05972.jpg";
import g26 from "@/assets/gallery/DSC07623.jpg";
import g27 from "@/assets/gallery/PJS04268.jpg";
import g28 from "@/assets/gallery/PJS09896.jpg";
import g29 from "@/assets/gallery/post (7).jpg";
import g30 from "@/assets/gallery/SPM04509.jpg";
import g31 from "@/assets/gallery/DSC_5871.jpg";
import g32 from "@/assets/gallery/DSC09066.JPG";
import g33 from "@/assets/gallery/PJS00554.JPG";
import g34 from "@/assets/gallery/DSC04771.JPG";

const PHOTOS = [g1, g31, g14, g29];

const SITE_URL = "https://www.photocrafters.in";

const weddingsBusinessSchema = {
  "@context": "https://schema.org",
  "@type": ["ProfessionalService", "LocalBusiness"],
  "@id": `${SITE_URL}/#business`,
  name: "The Photocrafters",
  description:
    "Candid wedding photography, cinematography, and custom wedding packages across Alappuzha, Kochi, Kerala, Chennai, Bangalore, Hyderabad & Mumbai.",
  url: `${SITE_URL}/`,
  image: `${SITE_URL}/og-weddings.jpg`,
  telephone: "+916282075839",
  email: "philipjameskarikkathra@gmail.com",
  priceRange: "₹₹₹",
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
    "https://www.instagram.com/the.photocrafters",
    "https://www.youtube.com/@the.photocrafter",
    "https://www.instagram.com/thecocoo.n/",
    "https://wa.me/message/MMC5NYNZJ6FQN1",
  ],
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title:
          "The Photocrafters | Wedding Photography & Films in Kerala, Chennai & Bangalore",
      },
      {
        name: "description",
        content:
          "Candid wedding photography, cinematography, and custom wedding packages across Alappuzha, Kochi, Kerala, Chennai, Bangalore, Hyderabad & Mumbai.",
      },
      {
        property: "og:title",
        content:
          "The Photocrafters | Wedding Photography & Films in Kerala, Chennai & Bangalore",
      },
      {
        property: "og:description",
        content:
          "Candid wedding photography, cinematography, and custom wedding packages across Alappuzha, Kochi, Kerala, Chennai, Bangalore, Hyderabad & Mumbai.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/` },
      { property: "og:image", content: `${SITE_URL}/og-weddings.jpg` },
      {
        property: "og:image:secure_url",
        content: `${SITE_URL}/og-weddings.jpg`,
      },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "twitter:title",
        content:
          "The Photocrafters | Wedding Photography & Films in Kerala, Chennai & Bangalore",
      },
      {
        name: "twitter:description",
        content:
          "Candid wedding photography, cinematography, and custom wedding packages across Alappuzha, Kochi, Kerala, Chennai, Bangalore, Hyderabad & Mumbai.",
      },
      { name: "twitter:image", content: `${SITE_URL}/og-weddings.jpg` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(weddingsBusinessSchema),
      },
    ],
  }),
  component: Landing,
});


/* ---------- Pricing config (hidden from UI) ---------- */
const PRICES = {
  travel: 6000,
  profitPerSide: 10000,
  drone: 7000,
  core8: { photo: 8000, video: 8000, candidPhoto: 9000, candidVideo: 9000 },
  pre4: { photo: 5000, video: 6000, candidPhoto: 5000, candidVideo: 6000 },
  deliv: { album: 14000, highlights: 6000, reels: 1000, usb: 1500 },
  addon: { prePhoto: 5000, preVideo: 6000 },
};

type Side = "single" | "both";
type Counter = { count: number; brideOn: boolean; groomOn: boolean };
const initial = (): Counter => ({ count: 0, brideOn: true, groomOn: true });

function useCounters<K extends string>(keys: readonly K[]) {
  const [state, setState] = useState<Record<K, Counter>>(
    () => Object.fromEntries(keys.map((k) => [k, initial()])) as Record<K, Counter>,
  );
  const set = (k: K, patch: Partial<Counter>) =>
    setState((s) => ({ ...s, [k]: { ...s[k], ...patch } }));
  const reset = () =>
    setState(Object.fromEntries(keys.map((k) => [k, initial()])) as Record<K, Counter>);
  return { state, set, reset };
}

/* ---------- Nav ---------- */
export const NAV = [
  { to: "/", label: "Weddings" },
  { to: "/cocoon", label: "Cocoon" },
  { to: "/packages", label: "Packages" },
  { to: "/packages", hash: "builder", label: "Custom Quote" },
  { to: "/gallery", label: "Gallery" },
  { to: "/blog", label: "Blog" },
  { to: "/", hash: "reviews", label: "Reviews" },
  { to: "/", hash: "contact", label: "Contact" },
];

const COCOON_NAV = [
  { to: "/", label: "Weddings" },
  { to: "/cocoon", label: "Cocoon" },
  { to: "/cocoon", hash: "packages", label: "Packages" },
  { to: "/cocoon", hash: "builder", label: "Custom Quote" },
  { to: "/cocoon", hash: "gallery", label: "Gallery" },
  { to: "/cocoon", hash: "films", label: "Films" },
  { to: "/cocoon", hash: "reviews", label: "Reviews" },
  { to: "/cocoon", hash: "contact", label: "Contact" },
];

export function Header({ variant = "weddings" }: { variant?: "weddings" | "cocoon" }) {
  const isCocoon = variant === "cocoon";
  const navItems = isCocoon ? COCOON_NAV : NAV;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    let rafId = 0;
    let prevScrolled = (window.scrollY || 0) > 40;
    setIsScrolled(prevScrolled);
    const check = () => {
      rafId = 0;
      const next = (window.scrollY || 0) > 40;
      if (next !== prevScrolled) {
        prevScrolled = next;
        setIsScrolled(next);
      }
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(check);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 w-full max-w-[100vw] overflow-x-clip border-b backdrop-blur-md transition-colors duration-200 ${
        isScrolled
          ? isCocoon
            ? "border-black/8 bg-[#faf8f5]/88 shadow-sm"
            : "border-[color:var(--olive)]/10 bg-white/85 shadow-sm"
          : isCocoon
            ? "border-transparent bg-[#faf8f5]/60"
            : "border-transparent bg-white/55"
      }`}
    >
      <div
        className={
          isCocoon
            ? "flex w-full max-w-[100vw] items-center justify-between gap-2 px-4 py-3 lg:px-12 lg:py-4"
            : "mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:py-4"
        }
      >
        <Link
          to={isCocoon ? "/cocoon" : "/"}
          className="flex min-w-0 items-center gap-2 sm:gap-3"
        >
          {isCocoon ? (
            <img
              src={cocoonLogoAsset}
              alt="Cocoon by The Crafters"
              className="h-9 w-auto object-contain sm:h-11"
              decoding="async"
            />
          ) : (
            <>
              <img
                src={logoAsset}
                alt="The Photocrafters Logo"
                className="h-8 w-8 shrink-0 object-contain sm:h-10 sm:w-10"
                decoding="async"
              />
              <span className="truncate font-display text-sm font-semibold tracking-wide text-[color:var(--olive)] sm:text-base lg:text-lg">
                the photocrafters
              </span>
            </>
          )}
        </Link>

        <nav className={`hidden items-center gap-6 lg:flex ${isCocoon ? "ml-auto" : ""}`}>
          {navItems.map((n) => {
            if (!isCocoon && n.label === "Cocoon") {
              return (
                <Link
                  key={n.label}
                  to="/cocoon"
                  className="inline-flex items-center gap-2 rounded-full border border-[#c5b49b]/70 bg-[#eef2ef] px-3.5 py-1.5 text-xs font-semibold text-[#3f5246] shadow-xs transition-all hover:border-[#3f5246]/40 hover:bg-[#e4ebe6]"
                >
                  <span>Cocoon</span>
                  <span className="rounded-full bg-[#c5b49b]/40 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#2c3530]">
                    Kids &amp; Milestones
                  </span>
                </Link>
              );
            }
            const isPrimaryBrand =
              (n.label === "Weddings" && !isCocoon) ||
              (n.label === "Cocoon" && isCocoon);
            return (
              <Link
                key={n.label}
                to={n.to}
                hash={n.hash}
                className={`text-sm font-medium transition-colors ${
                  isPrimaryBrand
                    ? isCocoon
                      ? "rounded-full bg-[#3f5246]/10 px-3 py-1 font-semibold text-[#3f5246]"
                      : "rounded-full bg-[color:var(--olive-tint)] px-3 py-1 font-semibold text-[color:var(--olive)]"
                    : isCocoon
                      ? "text-[#2c3530]/75 hover:text-[#3f5246]"
                      : "text-foreground/70 hover:text-[color:var(--olive)]"
                }`}
              >
                {n.label}
              </Link>
            );
          })}
          {isCocoon && (
            <a
              href="https://www.instagram.com/thecocoo.n/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Cocoon Instagram @thecocoo.n"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#c5b49b]/50 bg-[#faf8f5] px-3.5 py-1.5 text-xs font-semibold text-[#3f5246] transition-colors hover:bg-[#eef2ef]"
            >
              <svg viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5">
                <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="1.8" />
                <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
                <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" />
              </svg>
              <span>@thecocoo.n</span>
            </a>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:hidden">
          <Link
            to={isCocoon ? "/" : "/cocoon"}
            className={
              isCocoon
                ? "rounded-full border border-[#3f5246]/25 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#3f5246] sm:px-3"
                : "inline-flex items-center rounded-full border border-[#c5b49b]/70 bg-[#eef2ef] px-2.5 py-1.5 text-[11px] font-semibold text-[#3f5246] sm:px-3"
            }
          >
            {isCocoon ? "Weddings" : "Cocoon"}
          </Link>
          <Link
            to={isCocoon ? "/cocoon" : "/packages"}
            hash="builder"
            className={`rounded-full px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-transform hover:scale-[1.02] sm:px-4 sm:py-2 sm:text-xs ${
              isCocoon ? "bg-[#3f5246]" : "bg-[color:var(--olive)]"
            }`}
          >
            Quote
          </Link>
          {isCocoon && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-[#3f5246]/20 bg-white text-[#3f5246]"
            >
              {mobileMenuOpen ? (
                <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              )}
            </button>
          )}
        </div>
      </div>

      {isCocoon && mobileMenuOpen && (
        <div className="border-t border-black/5 bg-[#faf8f5]/95 px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="flex flex-wrap items-center gap-2">
            {navItems.map((n) => (
              <Link
                key={n.label}
                to={n.to}
                hash={n.hash}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-full border border-[#3f5246]/15 bg-white px-3 py-1.5 text-xs font-medium text-[#2c3530] hover:border-[#3f5246]/40 hover:text-[#3f5246]"
              >
                {n.label}
              </Link>
            ))}
            <a
              href="https://www.instagram.com/thecocoo.n/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#c5b49b]/60 bg-[#eef2ef] px-3 py-1.5 text-xs font-semibold text-[#3f5246]"
            >
              <span>@thecocoo.n</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}

/* ---------- Hero ---------- */
export function Hero() {
  return (
    <section id="home" className="relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 -right-40 h-[520px] w-[520px] rounded-full bg-[color:var(--olive-tint)] blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -left-40 h-[420px] w-[420px] rounded-full bg-[color:var(--olive-tint)] blur-3xl" />
      <div className="relative mx-auto grid max-w-7xl gap-8 px-6 pt-6 pb-20 lg:grid-cols-12 lg:gap-16 lg:pt-28 lg:pb-28">
        <div className="order-2 lg:order-1 lg:col-span-7">
          <span className="inline-flex items-center gap-2 rounded-full border border-[color:var(--olive)]/20 bg-white px-4 py-1.5 text-xs font-medium uppercase tracking-[0.18em] text-[color:var(--olive)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--olive)]" />
            Est. <CountUpNumber end={2020} start={2010} /> · <CountUpNumber end={100} start={40} suffix="+" /> Weddings
          </span>
          <h1 className="mt-5 font-display text-4xl leading-[1.06] font-semibold text-foreground sm:text-6xl lg:mt-6 lg:text-7xl lg:leading-[1.05]">
            Capturing <span className="italic text-[color:var(--olive)]">timeless dreams</span>
            <br /> across South India.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-foreground/70 sm:text-lg lg:mt-6">
            Since 2020, The Photocrafters has fulfilled 100+ clients' dreams. From intimate
            weddings to corporate shoots, we freeze your best moments in time.
          </p>
          <p className="mt-4 max-w-xl text-sm text-foreground/60">
            Proudly capturing memories across all of Kerala, Tamil Nadu (Chennai), Bangalore,
            Hyderabad, and Mumbai.
          </p>
          <div className="mt-8 flex flex-wrap gap-4 lg:mt-10">
            <Link
              to="/packages"
              hash="builder"
              className="rounded-2xl bg-[color:var(--olive)] px-7 py-4 text-sm font-semibold text-white shadow-lg shadow-[color:var(--olive)]/20 transition-transform duration-150 hover:scale-[1.02] active:scale-[0.97]"
            >
              Build Your Custom Package →
            </Link>
            <Link
              to="/packages"
              className="rounded-2xl border border-[color:var(--olive)]/25 bg-white px-7 py-4 text-sm font-semibold text-[color:var(--olive)] transition-all duration-150 hover:bg-[color:var(--olive-tint)] active:scale-[0.97]"
            >
              View Standard Packages
            </Link>
          </div>
        </div>
        <div className="relative order-1 lg:order-2 lg:col-span-5">
          <div className="grid grid-cols-2 gap-3 lg:gap-4">
            <img
              src={PHOTOS[0]}
              alt="Romantic Candid Wedding Couple Portrait in South India - The Photocrafters"
              className="aspect-[4/5] w-full rounded-2xl object-cover object-[50%_20%] shadow-lg lg:aspect-[3/4] lg:rounded-3xl lg:object-center"
              decoding="async"
            />
            <img
              src={PHOTOS[1]}
              alt="Candid Marriage Reception Moment in Kerala - The Photocrafters"
              className="mt-4 aspect-[4/5] w-full rounded-2xl object-cover object-[50%_20%] shadow-lg lg:mt-10 lg:aspect-[3/4] lg:rounded-3xl lg:object-center"
              decoding="async"
            />
            <img
              src={PHOTOS[2]}
              alt="Outdoor Pre-wedding Photoshoot Couple Pose - The Photocrafters"
              className="aspect-[4/5] w-full rounded-2xl object-cover object-[50%_20%] shadow-lg lg:aspect-[3/4] lg:rounded-3xl lg:object-center"
              decoding="async"
            />
            <img
              src={PHOTOS[3]}
              alt="Vibrant Haldi Ceremony Celebration Portrait - The Photocrafters"
              className="mt-4 aspect-[4/5] w-full rounded-2xl object-cover object-[50%_20%] shadow-lg lg:mt-10 lg:aspect-[3/4] lg:rounded-3xl lg:object-center"
              decoding="async"
            />
          </div>
        </div>

      </div>
    </section>
  );
}

/* ---------- Packages ---------- */
const CORE_KEYS = ["photo", "video", "candidPhoto", "candidVideo"] as const;
const PRE_KEYS = ["photo", "video", "candidPhoto", "candidVideo"] as const;
const DELIV_KEYS = ["album", "highlights", "reels", "usb"] as const;
const ADDON_KEYS = ["preVideo"] as const;
const CORE_EVENTS = ["Wedding", "Engagement"] as const;
const DRONE_SUPPORTED_EVENTS = [
  "Wedding",
  "Engagement",
  "Pre-Wedding",
  "Post-Wedding",
] as const;

function calcSideMult(side: Side, c: Counter): number {
  if (side === "single") return c.count > 0 ? 1 : 0;
  const active = (c.brideOn ? 1 : 0) + (c.groomOn ? 1 : 0);
  return c.count > 0 ? active : 0;
}

function hasCore8ServicesSelected(
  selectedEvents: readonly string[],
  eventState: Record<string, Record<string, Counter>>,
): boolean {
  for (const evt of selectedEvents) {
    if (!CORE_EVENTS.includes(evt as any)) continue;
    const services = eventState[evt] || {};
    for (const k of CORE_KEYS) {
      if ((services[k]?.count || 0) > 0) return true;
    }
  }
  return false;
}

function hasEventVideographySelected(
  side: Side,
  evt: string,
  eventState: Record<string, Record<string, Counter>>,
): boolean {
  const services = eventState[evt];
  if (!services) return false;
  if (CORE_EVENTS.includes(evt as any)) {
    return (
      calcSideMult(side, services.video) > 0 ||
      calcSideMult(side, services.candidVideo) > 0
    );
  }
  return (
    (services.video?.count || 0) > 0 ||
    (services.candidVideo?.count || 0) > 0
  );
}

function getCalcDisplayQuantity(
  side: Side,
  group: "core" | "pre" | "deliv" | "addon",
  key: string,
  count: number,
  counter?: Counter,
): number {
  if (count <= 0) return 0;
  if (side !== "both") return count;

  if (group === "core") {
    if (counter) {
      const active = (counter.brideOn ? 1 : 0) + (counter.groomOn ? 1 : 0);
      return count * active;
    }
    return count * 2;
  }

  if (group === "pre") {
    return count * 2;
  }

  if (group === "deliv") {
    if (key === "album" || key === "usb") {
      return count * 2;
    }
    return count;
  }

  return count;
}

function getCalcServiceCost(
  side: Side,
  group: "core" | "pre",
  key: "photo" | "video" | "candidPhoto" | "candidVideo",
  c: Counter,
): number {
  if (c.count <= 0) return 0;

  if (side === "single") {
    const rate = group === "core" ? PRICES.core8[key] : PRICES.pre4[key];
    return c.count * rate;
  }

  if (group === "core") {
    if (key === "photo") {
      const active = (c.brideOn ? 1 : 0) + (c.groomOn ? 1 : 0);
      if (active === 2) {
        return c.count * (PRICES.core8.photo + PRICES.core8.candidPhoto);
      }
      if (active === 1) {
        return c.count * PRICES.core8.photo;
      }
      return 0;
    }
    if (key === "video") {
      const active = (c.brideOn ? 1 : 0) + (c.groomOn ? 1 : 0);
      if (active === 2) {
        return c.count * (PRICES.core8.video + PRICES.core8.candidVideo);
      }
      if (active === 1) {
        return c.count * PRICES.core8.video;
      }
      return 0;
    }
    const rate = PRICES.core8[key];
    const active = (c.brideOn ? 1 : 0) + (c.groomOn ? 1 : 0);
    return c.count * rate * active;
  }

  if (key === "photo") {
    return c.count * (PRICES.pre4.photo + PRICES.pre4.candidPhoto);
  }
  if (key === "video") {
    return c.count * (PRICES.pre4.video + PRICES.pre4.candidVideo);
  }
  const rate = PRICES.pre4[key];
  return c.count * rate * 2;
}

function computeWeddingQuoteTotal(params: {
  side: Side;
  selectedEvents: readonly string[];
  eventState: Record<string, Record<string, Counter>>;
  delivState: Record<(typeof DELIV_KEYS)[number], Counter>;
  eventVideos: Record<string, number>;
  eventDrones: Record<string, number>;
  addonState?: Record<(typeof ADDON_KEYS)[number], Counter>;
  visibleAddonKeys?: readonly (typeof ADDON_KEYS)[number][];
}): { total: number; hasService: boolean } {
  const {
    side,
    selectedEvents,
    eventState,
    delivState,
    eventVideos,
    eventDrones,
    addonState,
    visibleAddonKeys = [],
  } = params;

  let baseSum = 0;
  let hasAnyService = false;
  const hasCore8 = hasCore8ServicesSelected(selectedEvents, eventState);

  selectedEvents.forEach((evt) => {
    const isCore = CORE_EVENTS.includes(evt as any);
    const services = eventState[evt] || {};

    CORE_KEYS.forEach((k) => {
      const c = services[k];
      if (c && c.count > 0) {
        if (isCore) {
          const cost = getCalcServiceCost(side, "core", k, c);
          const mult = calcSideMult(side, c);
          if (mult > 0) {
            hasAnyService = true;
            baseSum += cost;
          }
        } else {
          hasAnyService = true;
          baseSum += getCalcServiceCost(side, "pre", k, c);
        }
      }
    });
  });

  selectedEvents.forEach((evt) => {
    if (!DRONE_SUPPORTED_EVENTS.includes(evt as any)) return;
    const droneCount = eventDrones[evt] || 0;
    if (droneCount > 0 && hasEventVideographySelected(side, evt, eventState)) {
      hasAnyService = true;
      baseSum += PRICES.drone * droneCount;
    }
  });

  DELIV_KEYS.forEach((k) => {
    const c = delivState[k];
    if (c && c.count > 0) {
      hasAnyService = true;
      const displayCount = getCalcDisplayQuantity(side, "deliv", k, c.count);
      baseSum += PRICES.deliv[k] * displayCount;
    }
  });

  selectedEvents.forEach((evt) => {
    const videoCount = eventVideos[evt] || 0;
    if (videoCount > 0) {
      hasAnyService = true;
      baseSum += 2500 * videoCount;
    }
  });

  if (addonState) {
    visibleAddonKeys.forEach((k) => {
      const c = addonState[k];
      if (c && c.count > 0) {
        hasAnyService = true;
        const displayCount = getCalcDisplayQuantity(side, "addon", k, c.count);
        baseSum += PRICES.addon[k] * displayCount;
      }
    });
  }

  let t = baseSum;
  if (hasAnyService) {
    if (hasCore8) {
      t += PRICES.travel;
      t += side === "both" ? PRICES.profitPerSide * 2 : PRICES.profitPerSide;
      t += 5000;
    } else {
      t += 3000;
      t += 5000;
    }
    t += side === "both" ? 1200 : 600;
  }

  return { total: t, hasService: hasAnyService };
}

function buildStandardPackagePrice(options: {
  side: Side;
  withHelicam: boolean;
}): { price: string; split?: string } {
  const { side, withHelicam } = options;
  const makeEvent = (counts: Partial<Record<(typeof CORE_KEYS)[number], number>>) =>
    Object.fromEntries(
      CORE_KEYS.map((k) => [k, { count: counts[k] ?? 0, brideOn: true, groomOn: true }]),
    );
  const reelsCount = side === "both" ? 3 : 2;
  const dronesPerCoreEvent = withHelicam ? (side === "both" ? 2 : 1) : 0;

  const { total } = computeWeddingQuoteTotal({
    side,
    selectedEvents: ["Wedding", "Engagement", "Wedding Eve"],
    eventState: {
      Wedding: makeEvent({ photo: 1, video: 1 }),
      Engagement: makeEvent({ photo: 1, video: 1 }),
      "Wedding Eve": makeEvent({ photo: 1 }),
    },
    delivState: {
      album: { count: 1, brideOn: true, groomOn: true },
      highlights: { count: 1, brideOn: true, groomOn: true },
      reels: { count: reelsCount, brideOn: true, groomOn: true },
      usb: { count: 1, brideOn: true, groomOn: true },
    },
    eventVideos:
      side === "both" ? { Wedding: 1, Engagement: 1 } : {},
    eventDrones: {
      Wedding: dronesPerCoreEvent,
      Engagement: dronesPerCoreEvent,
    },
  });

  const formatted = `₹${total.toLocaleString("en-IN")}`;
  if (side === "both") {
    return {
      price: formatted,
      split: `Split: ₹${Math.round(total / 2).toLocaleString("en-IN")} each side`,
    };
  }
  return { price: formatted };
}

const BOTH_PREMIUM_TOTAL = buildStandardPackagePrice({ side: "both", withHelicam: true });
const BOTH_STANDARD_TOTAL = buildStandardPackagePrice({ side: "both", withHelicam: false });
const SINGLE_PREMIUM_TOTAL = buildStandardPackagePrice({ side: "single", withHelicam: true });
const SINGLE_STANDARD_TOTAL = buildStandardPackagePrice({ side: "single", withHelicam: false });

const PACKAGES = [
  {
    name: "Both Sides — Premium",
    price: BOTH_PREMIUM_TOTAL.price,
    split: BOTH_PREMIUM_TOTAL.split,
    featured: true,
    coverage: [
      "Engagement — Photo, Video, Candid Photo, Candid Video, Helicam / Drone (1 per side)",
      "Wedding Eve — 2 Photos (1 per side)",
      "Wedding Day — Photo, Video, Candid Photo, Candid Video, Helicam / Drone (1 per side)",
    ],
    deliverables: [
      "2× 80-page Premium Albums",
      "3–5 min Highlights",
      "Full Length Videos",
      "3 Reels",
      "20–30 next-day edits",
      "Digital Gallery + USB",
    ],
    comp: ["4 Frames", "2 Calendars", "2 Mini Albums", "Pre/Post Wedding Shoot"],
  },
  {
    name: "Both Sides — Standard",
    price: BOTH_STANDARD_TOTAL.price,
    split: BOTH_STANDARD_TOTAL.split,
    coverage: [
      "Engagement — Photo, Video, Candid Photo, Candid Video",
      "Wedding Eve — 2 Photos (1 per side)",
      "Wedding Day — Photo, Video, Candid Photo, Candid Video",
    ],
    deliverables: [
      "2× 80-page Premium Albums",
      "3–5 min Highlights",
      "Full Length Videos",
      "3 Reels",
      "20–30 next-day edits",
      "Digital Gallery + USB",
    ],
    comp: ["4 Frames", "2 Calendars", "2 Mini Albums", "Pre/Post Wedding Shoot"],
  },
  {
    name: "Single Side — Premium",
    price: SINGLE_PREMIUM_TOTAL.price,
    coverage: [
      "Engagement — Photo, Video, Helicam / Drone",
      "Wedding Eve — 1 Photo",
      "Wedding Day — Photo, Video, Helicam / Drone",
    ],
    deliverables: [
      "1× 80-page Premium Album",
      "Highlights",
      "2 Reels",
      "Next-day edits",
      "Digital Gallery + USB",
    ],
    comp: ["2 Frames", "1 Calendar", "1 Mini Album", "Pre/Post Shoot"],
  },
  {
    name: "Single Side — Standard",
    price: SINGLE_STANDARD_TOTAL.price,
    coverage: [
      "Engagement — Photo, Video",
      "Wedding Eve — 1 Photo",
      "Wedding Day — Photo, Video",
    ],
    deliverables: [
      "1× 80-page Premium Album",
      "Highlights",
      "2 Reels",
      "Next-day edits",
      "Digital Gallery + USB",
    ],
    comp: ["2 Frames", "1 Calendar", "1 Mini Album", "Pre/Post Shoot"],
  },
];

export function Packages() {
  const defaultIndex = useMemo(() => {
    const idx = PACKAGES.findIndex((p) => p.featured);
    return idx !== -1 ? idx : 0;
  }, []);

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
    cardRefs.current = cardRefs.current.slice(0, PACKAGES.length);
    setActiveIndex(defaultIndex);
    scrollToCard(defaultIndex, "auto");
    const frameId = requestAnimationFrame(() => {
      scrollToCard(defaultIndex, "auto");
    });
    return () => cancelAnimationFrame(frameId);
  }, [defaultIndex]);

  const handleCarouselScroll = () => {
    const container = carouselRef.current;
    if (!container) return;
    const viewportCenter = container.scrollLeft + container.clientWidth / 2;
    let closestIdx = 0;
    let closestDist = Number.POSITIVE_INFINITY;

    cardRefs.current.slice(0, PACKAGES.length).forEach((card, idx) => {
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

  const renderWeddingCard = (
    p: (typeof PACKAGES)[number],
    idx: number,
    isMobileCarousel: boolean,
  ) => {
    const isCenter = idx === activeIndex;
    return (
      <article
        key={`${isMobileCarousel ? "mobile" : "desktop"}-${p.name}`}
        ref={
          isMobileCarousel
            ? (el) => {
                cardRefs.current[idx] = el;
              }
            : undefined
        }
        className={`relative flex flex-col rounded-3xl border ${
          isMobileCarousel
            ? `w-[78%] shrink-0 snap-center p-5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:w-[72%] ${
                isCenter
                  ? "z-10 scale-100 opacity-100 shadow-[0_20px_50px_rgba(80,100,89,0.16)]"
                  : "z-0 scale-[0.9] opacity-65 shadow-xs"
              }`
            : "p-7 transition-all hover:-translate-y-1 hover:shadow-xl"
        } ${
          p.featured
            ? "border-[color:var(--olive)] bg-[color:var(--olive)] text-white shadow-lg shadow-[color:var(--olive)]/20"
            : "border-[color:var(--olive)]/12 bg-white"
        }`}
      >
        {p.featured && (
          <span className="absolute -top-3 right-6 z-20 rounded-full bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-[color:var(--olive)] shadow-xs">
            Most Loved
          </span>
        )}
        <h3 className={`font-display font-semibold ${isMobileCarousel ? "text-lg" : "text-xl"} ${p.featured ? "text-white" : ""}`}>
          {p.name}
        </h3>
        <div className={isMobileCarousel ? "mt-3" : "mt-5"}>
          <div className={`font-display font-semibold ${isMobileCarousel ? "text-2xl sm:text-3xl" : "text-3xl"} ${p.featured ? "text-white" : "text-[color:var(--olive)]"}`}>
            {p.price}
          </div>
          {p.split && (
            <div className={`mt-1 text-xs ${p.featured ? "text-white/70" : "text-foreground/50"}`}>
              {p.split}
            </div>
          )}
        </div>
        <div className={`${isMobileCarousel ? "my-4" : "my-6"} h-px w-full ${p.featured ? "bg-white/20" : "bg-[color:var(--olive)]/10"}`} />
        <div className={isMobileCarousel ? "mb-4" : "mb-6"}>
          <Block label="Coverage" items={p.coverage} inverted={p.featured} />
          <Block label="Deliverables" items={p.deliverables} inverted={p.featured} />
          <Block label="Complimentary" items={p.comp} inverted={p.featured} />
        </div>
        <MagneticAnchor
          href={`https://wa.me/916282075839?text=${encodeURIComponent(`Hello! I am interested in the ${p.name} package priced at ${p.price}. Can we discuss this further?`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={`mt-auto w-full rounded-2xl px-5 text-center text-sm font-semibold transition-colors ${
            isMobileCarousel ? "py-2.5" : "py-3"
          } ${
            p.featured
              ? "bg-white text-[color:var(--olive)] hover:bg-white/90"
              : "border border-[color:var(--olive)]/25 text-[color:var(--olive)] hover:bg-[color:var(--olive-tint)]"
          }`}
        >
          Enquire →
        </MagneticAnchor>
      </article>
    );
  };

  return (
    <section id="packages" className="mx-auto max-w-7xl px-6 py-20 sm:py-32">
      <KineticHeading className="mx-auto max-w-2xl text-center">
        <span className="text-xs font-medium uppercase tracking-[0.22em] text-[color:var(--olive)]">
          Curated collections
        </span>
        <h2 className="mt-4 font-display text-4xl font-semibold sm:text-5xl">
          Standard wedding packages
        </h2>
        <p className="mt-4 text-foreground/60">
          Four thoughtfully crafted collections. Or design your own below.
        </p>
      </KineticHeading>

      {/* Mobile (< md): Horizontal Swipeable Carousel with Peeking Adjacent Cards & Dots */}
      <div className="mt-8 -mx-6 md:hidden">
        <div
          ref={carouselRef}
          onScroll={handleCarouselScroll}
          className="no-scrollbar relative flex snap-x snap-mandatory gap-4 overflow-x-auto px-[11%] pt-6 pb-6 sm:px-[14%]"
        >
          {PACKAGES.map((p, idx) => renderWeddingCard(p, idx, true))}
        </div>
        <div className="mt-2 flex items-center justify-center gap-2">
          {PACKAGES.map((p, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={`dot-${p.name}`}
                type="button"
                aria-label={`View ${p.name} package`}
                onClick={() => {
                  setActiveIndex(idx);
                  scrollToCard(idx, "smooth");
                }}
                className={`h-2 cursor-pointer rounded-full transition-all duration-300 ${
                  isActive ? "w-6 bg-[color:var(--olive)]" : "w-2 bg-[color:var(--olive)]/25"
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Desktop (md+): Multi-Column Grid */}
      <div className="mt-16 hidden gap-6 md:grid md:grid-cols-2 xl:grid-cols-4">
        {PACKAGES.map((p, idx) => renderWeddingCard(p, idx, false))}
      </div>
    </section>
  );
}

function Block({ label, items, inverted }: { label: string; items: string[]; inverted?: boolean }) {
  return (
    <div className="mt-4">
      <div className={`text-[10px] font-semibold uppercase tracking-[0.18em] ${inverted ? "text-white/60" : "text-foreground/40"}`}>
        {label}
      </div>
      <ul className="mt-2 space-y-1.5">
        {items.map((i) => (
          <li key={i} className={`flex gap-2 text-xs leading-relaxed ${inverted ? "text-white/90" : "text-foreground/75"}`}>
            <span className={inverted ? "text-white" : "text-[color:var(--olive)]"}>◆</span>
            <span>{i}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Builder ---------- */
const CORE_LABELS: Record<(typeof CORE_KEYS)[number], string> = {
  photo: "Photography (8hr)",
  video: "Videography (8hr)",
  candidPhoto: "Candid Photo (8hr)",
  candidVideo: "Candid Video (8hr)",
};
const PRE_LABELS: Record<(typeof PRE_KEYS)[number], string> = {
  photo: "Pre-event Photo (4hr)",
  video: "Pre-event Video (4hr)",
  candidPhoto: "Pre-event Candid Photo",
  candidVideo: "Pre-event Candid Video",
};
const DELIV_LABELS: Record<(typeof DELIV_KEYS)[number], string> = {
  album: "80-page Premium Album",
  highlights: "Highlights Video",
  reels: "Social Reels",
  usb: "USB Drive",
};
const ADDON_LABELS: Record<(typeof ADDON_KEYS)[number], string> = {
  preVideo: "Pre/Post Video Shoot",
};

const ALL_EVENTS = [
  "Wedding",
  "Engagement",
  "Reception (4 hrs)",
  "Haldi",
  "Wedding Eve",
  "Mehendi",
  "Pre-Wedding",
  "Post-Wedding",
] as const;

export function Builder() {
  const [side, setSide] = useState<Side>("both");
  const [selectedEvents, setSelectedEvents] = useState<string[]>(["Wedding"]);

  const [eventState, setEventState] = useState<Record<string, Record<string, Counter>>>(() => {
    const initEvent = () => Object.fromEntries(CORE_KEYS.map((k) => [k, initial()]));
    return {
      Wedding: initEvent(),
      Engagement: initEvent(),
      "Reception (4 hrs)": initEvent(),
      "Wedding Eve": initEvent(),
      Haldi: initEvent(),
      Mehendi: initEvent(),
      "Pre-Wedding": initEvent(),
      "Post-Wedding": initEvent(),
    };
  });

  const [eventVideos, setEventVideos] = useState<Record<string, number>>(() => ({
    Wedding: 0,
    Engagement: 0,
    "Reception (4 hrs)": 0,
    "Wedding Eve": 0,
    Haldi: 0,
    Mehendi: 0,
    "Pre-Wedding": 0,
    "Post-Wedding": 0,
  }));

  const [eventDrones, setEventDrones] = useState<Record<string, number>>(() => ({
    Wedding: 0,
    Engagement: 0,
    "Pre-Wedding": 0,
    "Post-Wedding": 0,
  }));

  const deliv = useCounters(DELIV_KEYS);
  const addon = useCounters(ADDON_KEYS);
  const hidePreVideoAddon = selectedEvents.includes("Pre-Wedding") || selectedEvents.includes("Post-Wedding");
  const visibleAddonKeys = ADDON_KEYS.filter((k) => !(k === "preVideo" && hidePreVideoAddon));
  const [isQuoteCalculated, setIsQuoteCalculated] = useState(false);
  const [isDelivOpen, setIsDelivOpen] = useState(false);
  const [isAddonOpen, setIsAddonOpen] = useState(false);

  const sideMult = (c: Counter) => calcSideMult(side, c);

  const hasEventVideography = (evt: string): boolean =>
    hasEventVideographySelected(side, evt, eventState);

  const toggleEvent = (evt: string) => {
    setSelectedEvents((prev) =>
      prev.includes(evt) ? prev.filter((e) => e !== evt) : [...prev, evt]
    );
  };

  const handleClearAll = () => {
    const initEvent = () => Object.fromEntries(CORE_KEYS.map((k) => [k, initial()]));
    setEventState({
      Wedding: initEvent(),
      Engagement: initEvent(),
      "Reception (4 hrs)": initEvent(),
      "Wedding Eve": initEvent(),
      Haldi: initEvent(),
      Mehendi: initEvent(),
      "Pre-Wedding": initEvent(),
      "Post-Wedding": initEvent(),
    });
    setEventVideos({
      Wedding: 0,
      Engagement: 0,
      "Reception (4 hrs)": 0,
      "Wedding Eve": 0,
      Haldi: 0,
      Mehendi: 0,
      "Pre-Wedding": 0,
      "Post-Wedding": 0,
    });
    setEventDrones({
      Wedding: 0,
      Engagement: 0,
      "Pre-Wedding": 0,
      "Post-Wedding": 0,
    });
    deliv.reset();
    addon.reset();
    setIsQuoteCalculated(false);
  };

  const setEventService = (evt: string, key: string, patch: Partial<Counter>) => {
    setEventState((s) => ({
      ...s,
      [evt]: {
        ...s[evt],
        [key]: {
          ...s[evt][key],
          ...patch,
        },
      },
    }));
  };

  const getEventLabels = (evtName: string): Record<string, string> => {
    if (evtName === "Pre-Wedding" || evtName === "Post-Wedding") {
      return {
        photo: "Photography (4hr)",
        video: "Videography (4hr)",
        candidPhoto: "Candid Photo (4hr)",
        candidVideo: "Candid Video (4hr)",
      };
    }
    const isCore = CORE_EVENTS.includes(evtName as any);
    return isCore ? CORE_LABELS : PRE_LABELS;
  };

  const hasCore8Services = useMemo(
    () => hasCore8ServicesSelected(selectedEvents, eventState),
    [eventState, selectedEvents],
  );

  const getDisplayQuantity = (
    group: "core" | "pre" | "deliv" | "addon",
    key: string,
    count: number,
    counter?: Counter,
  ): number => getCalcDisplayQuantity(side, group, key, count, counter);

  const hasSelectedServices = useMemo(() => {
    let coreCrewCount = 0;
    selectedEvents.forEach((evt) => {
      const services = eventState[evt] || {};
      (Object.keys(services) as (typeof CORE_KEYS)[number][]).forEach((k) => {
        coreCrewCount += services[k]?.count || 0;
      });
    });
    let paidAddonCount = 0;
    visibleAddonKeys.forEach((k) => {
      paidAddonCount += addon.state[k]?.count || 0;
    });
    return coreCrewCount > 0 || paidAddonCount > 0;
  }, [eventState, selectedEvents, addon.state, visibleAddonKeys]);

  useEffect(() => {
    setEventVideos((prev) => {
      let changed = false;
      const next = { ...prev };
      Object.keys(next).forEach((evt) => {
        const isCore = CORE_EVENTS.includes(evt as any);
        if (isCore) {
          const vCount = eventState[evt]?.video?.count || 0;
          const hasTwoVideo = (side === "single" && vCount >= 2) || (side === "both" && vCount >= 1);
          if (!hasTwoVideo && next[evt] > 0) {
            next[evt] = 0;
            changed = true;
          }
        } else {
          if (next[evt] > 0) {
            next[evt] = 0;
            changed = true;
          }
        }
      });
      return changed ? next : prev;
    });
  }, [eventState, side]);

  useEffect(() => {
    setEventDrones((prev) => {
      let changed = false;
      const next = { ...prev };
      DRONE_SUPPORTED_EVENTS.forEach((evt) => {
        const hasVideo = hasEventVideography(evt);
        const curr = next[evt] || 0;
        if (!hasVideo && curr > 0) {
          next[evt] = 0;
          changed = true;
        } else if (side === "single" && curr > 1) {
          next[evt] = 1;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventState, side]);

  useEffect(() => {
    setIsQuoteCalculated(false);
  }, [eventState, deliv.state, addon.state, side, selectedEvents, eventVideos, eventDrones]);

  useEffect(() => {
    if (hasCore8Services) {
      setEventState((prev) => {
        let changed = false;
        const next = { ...prev };
        ["Pre-Wedding", "Post-Wedding"].forEach((evt) => {
          if ((next[evt]?.photo?.count || 0) > 0 || (next[evt]?.candidPhoto?.count || 0) > 0) {
            next[evt] = {
              ...next[evt],
              photo: { ...next[evt].photo, count: 0 },
              candidPhoto: { ...next[evt].candidPhoto, count: 0 },
            };
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }
  }, [hasCore8Services]);

  const { total, hasService } = useMemo(
    () =>
      computeWeddingQuoteTotal({
        side,
        selectedEvents,
        eventState,
        delivState: deliv.state,
        eventVideos,
        eventDrones,
        addonState: addon.state,
        visibleAddonKeys,
      }),
    [
      eventState,
      deliv.state,
      addon.state,
      side,
      selectedEvents,
      eventVideos,
      eventDrones,
      visibleAddonKeys,
    ],
  );

  // Group active services per event for rendering & WhatsApp
  const activeEventsData = selectedEvents.map((evt) => {
    const isCore = CORE_EVENTS.includes(evt as any);
    const services = eventState[evt] || {};
    const items: { label: string; count: number; sideText?: string }[] = [];

    (Object.keys(services) as (typeof CORE_KEYS)[number][]).forEach((k) => {
      const c = services[k];
      if (!c || c.count <= 0) return;

      if (isCore) {
        const mult = sideMult(c);
        if (mult > 0) {
          let sideText = "";
          if (side === "both") {
            const parts: string[] = [];
            if (c.brideOn) parts.push("Bride");
            if (c.groomOn) parts.push("Groom");
            if (parts.length > 0) {
              sideText = ` (${parts.join(" + ")})`;
            }
          }
          if (side === "both" && mult === 2) {
            // Split display standard & candid
            const labelName = k === "photo" ? "Photography (8hr)" : "Videography (8hr)";
            const candidLabelName = k === "photo" ? "Candid Photography (8hr)" : "Candid Videography (8hr)";
            items.push({ label: labelName, count: c.count, sideText });
            items.push({ label: candidLabelName, count: c.count, sideText });
          } else {
            const labelName = k === "photo" ? "Photography (8hr)" : "Videography (8hr)";
            items.push({ label: labelName, count: c.count, sideText });
          }
        }
      } else {
        const mult = side === "both" ? 2 : 1;
        const displayCount = c.count * mult;
        const label = getEventLabels(evt)[k];
        items.push({ label, count: displayCount });
      }
    });

    if (DRONE_SUPPORTED_EVENTS.includes(evt as any)) {
      const droneCount = eventDrones[evt] || 0;
      if (droneCount > 0 && hasEventVideography(evt)) {
        const sideText =
          side === "both"
            ? droneCount === 2
              ? " (1 drone per side)"
              : " (1 shared drone for both sides)"
            : "";
        items.push({
          label: "Helicam / Drone Videography",
          count: droneCount,
          sideText,
        });
      }
    }

    return { name: evt, items };
  }).filter(evtData => evtData.items.length > 0);

  const activeDelivItems = (Object.keys(deliv.state) as (typeof DELIV_KEYS)[number][])
    .map((k) => {
      const c = deliv.state[k];
      if (c.count <= 0) return null;
      const displayCount = getDisplayQuantity("deliv", k, c.count);
      return { label: DELIV_LABELS[k], count: displayCount };
    })
    .filter((x) => x !== null) as { label: string; count: number }[];

  const activeAddonItems = visibleAddonKeys
    .map((k) => {
      const c = addon.state[k];
      if (!c || c.count <= 0) return null;
      const displayCount = getDisplayQuantity("addon", k, c.count);
      return { label: ADDON_LABELS[k], count: displayCount };
    })
    .filter((x) => x !== null) as { label: string; count: number }[];

  const activeEventVideos: { label: string; count: number }[] = [];
  selectedEvents.forEach((evt) => {
    const count = eventVideos[evt] || 0;
    if (count > 0) {
      activeEventVideos.push({ label: `${evt} Full Video`, count });
    }
  });

  const allDeliverables = [...activeDelivItems, ...activeEventVideos, ...activeAddonItems];

  const activeComplimentaryItems: { label: string; count: number }[] = [];
  if (hasService) {
    if (deliv.state.album.count > 0) {
      activeComplimentaryItems.push({ label: "Wall Calendar", count: 2 });
      activeComplimentaryItems.push({ label: "Mini Album", count: 2 });
    }
    activeComplimentaryItems.push({ label: "Photo Frame", count: side === "both" ? 4 : 2 });
    if (hasCore8Services) {
      activeComplimentaryItems.push({ label: "Pre/Post Wedding Photography (Included)", count: 1 });
    }
    selectedEvents.forEach((evt) => {
      activeComplimentaryItems.push({ label: `Next-Day Edited Photos (${evt})`, count: 25 });
    });
    activeComplimentaryItems.push({ label: "Digital Photo Gallery", count: 1 });
  }

  const handleSendQuote = () => {
    if (!hasService) return;

    const selectedItemsText: string[] = [];

    // Dynamic event groupings
    activeEventsData.forEach((evtData) => {
      selectedItemsText.push(`\n*${evtData.name.toUpperCase()}*`);
      evtData.items.forEach((item) => {
        selectedItemsText.push(`- ${item.count}x ${item.label}${item.sideText || ""}`);
      });
    });

    // Static deliverables grouping
    if (allDeliverables.length > 0) {
      selectedItemsText.push(`\n*DELIVERABLES*`);
      allDeliverables.forEach((item) => {
        selectedItemsText.push(`- ${item.count}x ${item.label}`);
      });
    }

    // Complimentary grouping
    if (activeComplimentaryItems.length > 0) {
      selectedItemsText.push(`\n*COMPLIMENTARY*`);
      activeComplimentaryItems.forEach((item) => {
        if (item.label === "Digital Photo Gallery" || item.label.startsWith("Next-Day") || item.label.endsWith("(Included)")) {
          selectedItemsText.push(`- ${item.label}`);
        } else {
          selectedItemsText.push(`- ${item.count}x ${item.label}`);
        }
      });
    }

    const servicesList = selectedItemsText.join("\n");
    const formattedTotal = `₹${total.toLocaleString("en-IN")}`;
    const coverageText = side === "both" ? "Both Sides" : "Single Side";

    const message = `Hello The Photocrafters, I would like a quote for my wedding:
Coverage: ${coverageText}
${servicesList}

Estimated Total: ${formattedTotal}`;

    const encodedMessage = encodeURIComponent(message);
    const url = `https://wa.me/916282075839?text=${encodedMessage}`;
    window.open(url, "_blank");
  };

  return (
    <section id="builder" className="bg-[color:var(--olive-tint)]/40 py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-6">
        <KineticHeading className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-medium uppercase tracking-[0.22em] text-[color:var(--olive)]">
            Design your day
          </span>
          <h2 className="mt-4 font-display text-4xl font-semibold sm:text-5xl">
            Build your custom package
          </h2>
          <p className="mt-4 text-foreground/60">
            Toggle exactly what you need. Your estimate updates instantly.
          </p>
        </KineticHeading>

        <div className="mt-14 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Form content */}
          <div className="lg:col-span-8 space-y-6">
            {/* Step 1 */}
            <div className="rounded-3xl border border-[color:var(--olive)]/12 bg-white p-8">
              <StepLabel n={1} title="Which side are we covering?" />
              <div className="mt-6 flex flex-wrap gap-3">
                {(["single", "both"] as Side[]).map((s) => (
                  <button
                    key={s}
                    onClick={() => setSide(s)}
                    className={`rounded-2xl px-6 py-3 text-sm font-semibold transition-all ${
                      side === s
                        ? "bg-[color:var(--olive)] text-white shadow-md"
                        : "border border-[color:var(--olive)]/20 text-foreground/70 hover:border-[color:var(--olive)]/50"
                    }`}
                  >
                    {s === "single" ? "Single Side" : "Both Sides (Bride + Groom)"}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2 */}
            <div className="rounded-3xl border border-[color:var(--olive)]/12 bg-white p-8">
              <StepLabel n={2} title="Select your events" />
              <div className="mt-6 flex flex-wrap gap-3">
                {ALL_EVENTS.map((evt) => {
                  const isSelected = selectedEvents.includes(evt);
                  return (
                    <button
                      key={evt}
                      onClick={() => toggleEvent(evt)}
                      className={`rounded-2xl px-6 py-3 text-sm font-semibold transition-all cursor-pointer ${
                        isSelected
                          ? "bg-[color:var(--olive)] text-white shadow-md"
                          : "border border-[color:var(--olive)]/20 text-foreground/70 hover:border-[color:var(--olive)]/50"
                      }`}
                    >
                      {evt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dynamic Event blocks */}
            {selectedEvents.map((evt, idx) => {
              const isCore = CORE_EVENTS.includes(evt as any);
              const isDroneSupported = DRONE_SUPPORTED_EVENTS.includes(evt as any);
              const stepNum = 3 + idx;
              const title =
                evt === "Reception (4 hrs)"
                  ? "Reception Services (4hr coverage)"
                  : `${evt} Services (${isCore ? "8hr coverage" : "4hr coverage"})`;
              const keys = (isCore ? CORE_KEYS : PRE_KEYS)
                .filter((k) => side !== "both" || (k !== "candidPhoto" && k !== "candidVideo"))
                .filter((k) => {
                  if (hasCore8Services && (evt === "Pre-Wedding" || evt === "Post-Wedding")) {
                    if (k === "photo" || k === "candidPhoto") return false;
                  }
                  return true;
                });
              const labels = getEventLabels(evt);

              return (
                <Group
                  key={evt}
                  n={stepNum}
                  title={title}
                  keys={keys as unknown as string[]}
                  labels={labels as Record<string, string>}
                  state={eventState[evt] || {}}
                  set={(k, p) => setEventService(evt, k, p)}
                  side={side}
                  advanced={isCore}
                  droneSupported={isDroneSupported}
                  hasVideography={hasEventVideography(evt)}
                  droneCount={eventDrones[evt] || 0}
                  onToggleDrone={() => {
                    if (!hasEventVideography(evt)) return;
                    setEventDrones((prev) => {
                      const curr = prev[evt] || 0;
                      const nextVal = curr > 0 ? 0 : side === "both" ? 2 : 1;
                      return { ...prev, [evt]: nextVal };
                    });
                  }}
                  onStepDrone={(nextVal) => {
                    if (!hasEventVideography(evt)) return;
                    const maxDrones = side === "both" ? 2 : 1;
                    const clamped = Math.max(1, Math.min(maxDrones, nextVal));
                    setEventDrones((prev) => ({ ...prev, [evt]: clamped }));
                  }}
                />
              );
            })}

            {/* Step: Deliverables */}
            <div className="rounded-3xl border border-[color:var(--olive)]/12 bg-white p-8">
              <button
                onClick={() => hasSelectedServices && setIsDelivOpen(!isDelivOpen)}
                disabled={!hasSelectedServices}
                className={`w-full flex items-center justify-between text-left focus:outline-none px-6 py-5 rounded-2xl border border-[color:var(--olive)]/12 bg-[color:var(--olive-tint)]/35 hover:bg-[color:var(--olive-tint)]/50 transition-all ${
                  !hasSelectedServices ? "cursor-not-allowed opacity-50 bg-gray-50 border-gray-200" : "cursor-pointer"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-[color:var(--olive)] font-display text-sm font-bold text-white">
                    {3 + selectedEvents.length}
                  </span>
                  <span className="font-display text-base font-bold text-foreground">
                    Deliverables
                  </span>
                </div>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2.5}
                  stroke="currentColor"
                  className={`h-5 w-5 text-[color:var(--olive)] transition-transform duration-300 ${
                    isDelivOpen && hasSelectedServices ? "rotate-180" : ""
                  }`}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                </svg>
              </button>

              {!hasSelectedServices && (
                <p className="mt-2 text-xs italic text-foreground/50 px-2">
                  Please select at least one coverage service to unlock deliverables and add-ons.
                </p>
              )}
              
              {isDelivOpen && hasSelectedServices && (
                <div className="mt-6 border-t border-foreground/5 pt-6">
                  <p className="text-xs text-foreground/50">
                    Frames, calendars & mini albums are complimentary when the main Album is included.
                  </p>
                  
                  {/* Standard Deliverables Grid */}
                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    {DELIV_KEYS.map((k) => (
                      <Item
                        key={k}
                        label={DELIV_LABELS[k]}
                        c={deliv.state[k]}
                        onCount={(count) => deliv.set(k, { count: Math.max(0, count) })}
                        onSide={(patch) => deliv.set(k, patch)}
                        side={side}
                      />
                    ))}
                  </div>

                  {/* Dynamic Event Videos Section */}
                  {selectedEvents.some((evt) => {
                    const isCore = CORE_EVENTS.includes(evt as any);
                    if (!isCore) return false;
                    const vCount = eventState[evt]?.video?.count || 0;
                    const hasTwoVideo = (side === "single" && vCount >= 2) || (side === "both" && vCount >= 1);
                    return hasTwoVideo;
                  }) && (
                    <div className="mt-8 border-t border-foreground/5 pt-6">
                      <h4 className="font-display text-sm font-semibold text-foreground">
                        Event Full Length Videos
                      </h4>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {selectedEvents
                          .filter((evt) => {
                            const isCore = CORE_EVENTS.includes(evt as any);
                            if (!isCore) return false;
                            const vCount = eventState[evt]?.video?.count || 0;
                            const hasTwoVideo = (side === "single" && vCount >= 2) || (side === "both" && vCount >= 1);
                            return hasTwoVideo;
                          })
                          .map((evt) => {
                            const count = eventVideos[evt] || 0;
                            const counterObj = { count, brideOn: true, groomOn: true };
                            return (
                              <Item
                                key={evt}
                                label={`${evt} Full Video`}
                                c={counterObj}
                                onCount={(newCount) => {
                                  setEventVideos((prev) => ({
                                    ...prev,
                                    [evt]: Math.max(0, newCount),
                                  }));
                                }}
                                onSide={() => {}}
                                side={side}
                              />
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Step: Add-ons */}
            {visibleAddonKeys.length > 0 && (
              <div className="rounded-3xl border border-[color:var(--olive)]/12 bg-white p-8">
                <button
                  onClick={() => hasSelectedServices && setIsAddonOpen(!isAddonOpen)}
                  disabled={!hasSelectedServices}
                  className={`w-full flex items-center justify-between text-left focus:outline-none px-6 py-5 rounded-2xl border border-[color:var(--olive)]/12 bg-[color:var(--olive-tint)]/35 hover:bg-[color:var(--olive-tint)]/50 transition-all ${
                    !hasSelectedServices ? "cursor-not-allowed opacity-50 bg-gray-50 border-gray-200" : "cursor-pointer"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-[color:var(--olive)] font-display text-sm font-bold text-white">
                      {3 + selectedEvents.length + 1}
                    </span>
                    <span className="font-display text-base font-bold text-foreground">
                      Add-ons
                    </span>
                  </div>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2.5}
                    stroke="currentColor"
                    className={`h-5 w-5 text-[color:var(--olive)] transition-transform duration-300 ${
                      isAddonOpen && hasSelectedServices ? "rotate-180" : ""
                    }`}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                  </svg>
                </button>

                {!hasSelectedServices && (
                  <p className="mt-2 text-xs italic text-foreground/50 px-2">
                    Please select at least one coverage service to unlock deliverables and add-ons.
                  </p>
                )}

                {isAddonOpen && hasSelectedServices && (
                  <div className="mt-6 border-t border-foreground/5 pt-6">
                    <div className="grid gap-3 sm:grid-cols-2">
                      {visibleAddonKeys.map((k) => (
                        <Item
                          key={k}
                          label={ADDON_LABELS[k]}
                          c={addon.state[k]}
                          onCount={(count) => addon.set(k, { count: Math.max(0, count) })}
                          onSide={(patch) => addon.set(k, patch)}
                          side={side}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Complimentary Add-ons (Included) */}
            <div className="rounded-3xl border border-[color:var(--olive)]/12 bg-white p-8">
              <h3 className="font-display text-lg font-semibold text-foreground flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-[color:var(--olive)] text-sm font-semibold text-white">
                  🎁
                </span>
                Complimentary Add-ons (Included)
              </h3>
              <div className="mt-6 space-y-4">
                {/* Album Freebies */}
                {deliv.state.album.count > 0 && (
                  <div className="flex items-start gap-3 rounded-2xl bg-emerald-50/50 p-4 border border-emerald-500/10">
                    <span className="text-emerald-600 text-lg">✓</span>
                    <div>
                      <div className="text-sm font-semibold text-emerald-800">Album Perks</div>
                      <div className="text-xs text-emerald-700/80 mt-0.5">
                        2x Wall Calendars & 2x Mini Albums (Complimentary with your Premium Album)
                      </div>
                    </div>
                  </div>
                )}
                {/* Pre/Post Photography */}
                {hasCore8Services && (
                  <div className="flex items-start gap-3 rounded-2xl bg-emerald-50/50 p-4 border border-emerald-500/10">
                    <span className="text-emerald-600 text-lg">✓</span>
                    <div>
                      <div className="text-sm font-semibold text-emerald-800">Pre/Post Wedding Photography (Included)</div>
                      <div className="text-xs text-emerald-700/80 mt-0.5">
                        Professional Pre/Post wedding photo shoot complimentary with your package
                      </div>
                    </div>
                  </div>
                )}                {/* Dynamic Photo Frames */}
                <div className="flex items-start gap-3 rounded-2xl bg-emerald-50/50 p-4 border border-emerald-500/10">
                  <span className="text-emerald-600 text-lg">✓</span>
                  <div>
                    <div className="text-sm font-semibold text-emerald-800">Photo Frames</div>
                    <div className="text-xs text-emerald-700/80 mt-0.5">
                      {side === "both" ? "4x Photo Frames" : "2x Photo Frames"} included with your package
                    </div>
                  </div>
                </div>

                {/* Always Included */}
                <div className="flex items-start gap-3 rounded-2xl bg-emerald-50/50 p-4 border border-emerald-500/10">
                  <span className="text-emerald-600 text-lg">✓</span>
                  <div>
                    <div className="text-sm font-semibold text-emerald-800">Standard Inclusions</div>
                    <div className="text-xs text-emerald-700/80 mt-0.5">
                      20-30 Next-Day Edited Photos (per event) & 1x Digital Photo Gallery
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Sidebar */}
          <div className="lg:col-span-4">
            <div className="sticky top-24 space-y-6">
              <div className="rounded-3xl border border-[color:var(--olive)]/12 bg-white p-6 shadow-sm shadow-[color:var(--olive)]/5">
                <div className="flex items-center justify-between gap-3 border-b border-foreground/5 pb-2">
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    Your Custom Package
                  </h3>
                  {hasService && (
                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center rounded-lg px-2 text-xs font-medium text-foreground/55 underline decoration-foreground/25 underline-offset-4 transition-colors hover:text-[#3f5246] hover:decoration-[#3f5246]"
                    >
                      Clear All
                    </button>
                  )}
                </div>

                {!hasService ? (
                  <p className="mt-4 text-sm text-foreground/50 italic">
                    No services selected yet. Toggle options on the left to build your package.
                  </p>
                ) : (
                  <div className="mt-4 space-y-5">
                    {activeEventsData.map((evtData) => (
                      <div key={evtData.name}>
                        <h4 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[color:var(--olive)]">
                          {evtData.name}
                        </h4>
                        <ul className="mt-2 space-y-1.5">
                          {evtData.items.map((item, idx) => (
                            <li key={idx} className="flex gap-2 text-sm text-foreground/75 leading-relaxed">
                              <span>◆</span>
                              <span>{item.count}x {item.label}{item.sideText || ""}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}

                    {allDeliverables.length > 0 && (
                      <div>
                        <h4 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[color:var(--olive)]">
                          DELIVERABLES
                        </h4>
                        <ul className="mt-2 space-y-1.5">
                          {allDeliverables.map((item, idx) => (
                            <li key={idx} className="flex gap-2 text-sm text-foreground/75 leading-relaxed">
                              <span>◆</span>
                              <span>{item.count}x {item.label}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {activeComplimentaryItems.length > 0 && (
                      <div>
                        <h4 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[color:var(--olive)]">
                          COMPLIMENTARY
                        </h4>
                        <ul className="mt-2 space-y-1.5">
                          {activeComplimentaryItems.map((item, idx) => (
                            <li key={idx} className="flex gap-2 text-sm text-emerald-700 leading-relaxed">
                              <span>◆</span>
                              <span>
                                {item.label === "Digital Photo Gallery" || item.label.startsWith("Next-Day")
                                  ? `${item.label}`
                                  : `${item.count}x ${item.label}`}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="border-t border-foreground/5 pt-4">
                      {isQuoteCalculated ? (
                        <div className="flex items-baseline justify-between">
                          <span className="text-sm font-semibold text-foreground/70">Total:</span>
                          <span className="font-display text-2xl font-bold text-[color:var(--olive)] sm:text-3xl">
                            ₹{total.toLocaleString("en-IN")}
                          </span>
                        </div>
                      ) : (
                        <div className="text-sm italic text-foreground/45 text-center py-1">
                          Pending Quote
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Sticky total */}
        <div className="sticky bottom-4 z-30 mt-10">
          <div className="mx-auto flex flex-col items-center justify-between gap-4 rounded-3xl border border-[color:var(--olive)]/15 bg-white/90 p-6 shadow-2xl shadow-[color:var(--olive)]/10 backdrop-blur-md sm:flex-row sm:p-7">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-foreground/50">
                Estimated custom investment
              </div>
              <div className="mt-1">
                {hasService ? (
                  isQuoteCalculated ? (
                    <div className="font-display text-3xl font-semibold text-[color:var(--olive)] sm:text-4xl">
                      ₹{total.toLocaleString("en-IN")}
                    </div>
                  ) : (
                    <span className="text-sm italic text-muted-foreground">
                      Click "Get Quote" to reveal estimated rate
                    </span>
                  )
                ) : (
                  <span className="text-sm text-foreground/50">
                    Select at least one service
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={() => {
                if (!isQuoteCalculated) {
                  setIsQuoteCalculated(true);
                } else {
                  handleSendQuote();
                }
              }}
              disabled={!hasService}
              className={`rounded-2xl px-7 py-4 text-sm font-semibold transition-transform hover:scale-[1.02] ${
                hasService
                  ? "bg-[color:var(--olive)] text-white shadow-md cursor-pointer"
                  : "cursor-not-allowed border border-foreground/10 text-foreground/40"
              }`}
            >
              {isQuoteCalculated ? "Send my quote →" : "Get Quote"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function StepLabel({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-8 w-8 place-items-center rounded-full bg-[color:var(--olive)] font-display text-sm font-semibold text-white">
        {n}
      </span>
      <h3 className="font-display text-lg font-semibold">{title}</h3>
    </div>
  );
}

function Group({
  n,
  title,
  keys,
  labels,
  state,
  set,
  side,
  advanced,
  note,
  droneSupported,
  hasVideography,
  droneCount = 0,
  onToggleDrone,
  onStepDrone,
}: {
  n: number;
  title: string;
  keys: string[];
  labels: Record<string, string>;
  state: Record<string, Counter>;
  set: (k: string, p: Partial<Counter>) => void;
  side: Side;
  advanced?: boolean;
  note?: string;
  droneSupported?: boolean;
  hasVideography?: boolean;
  droneCount?: number;
  onToggleDrone?: () => void;
  onStepDrone?: (nextCount: number) => void;
}) {
  const droneActive = Boolean(droneSupported && hasVideography && droneCount > 0);
  const droneHelperText = !hasVideography
    ? "Requires videography selected"
    : droneActive
      ? side === "both"
        ? droneCount >= 2
          ? "1 drone per side (2 total)"
          : "1 shared drone for both sides"
        : "1 drone"
      : "Aerial drone coverage for this event";

  return (
    <div className="mt-6 rounded-3xl border border-[color:var(--olive)]/12 bg-white p-8">
      <StepLabel n={n} title={title} />
      {note && <p className="mt-3 text-xs text-foreground/50">{note}</p>}
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {keys.map((k) => (
          <Item
            key={k}
            label={labels[k]}
            c={state[k]}
            onCount={(count) => set(k, { count: Math.max(0, count) })}
            onSide={(patch) => set(k, patch)}
            side={side}
            advanced={advanced}
          />
        ))}
      </div>

      {droneSupported && (
        <div
          className={`mt-3 rounded-2xl border p-4 transition-all ${
            !hasVideography
              ? "border-foreground/10 bg-gray-50/70 opacity-65"
              : droneActive
                ? "border-[color:var(--olive)]/40 bg-[color:var(--olive-tint)]/60"
                : "border-[color:var(--olive)]/10 bg-white"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-foreground">
                Helicam / Drone Videography
              </div>
              <div
                className={`mt-0.5 text-[11px] ${
                  !hasVideography
                    ? "italic text-foreground/55"
                    : droneActive
                      ? "font-medium text-[color:var(--olive)]"
                      : "text-foreground/55"
                }`}
              >
                {droneHelperText}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {droneActive && side === "both" && onStepDrone && (
                <div className="flex shrink-0 items-center gap-1 rounded-full border border-[color:var(--olive)]/20 bg-white p-1">
                  <button
                    type="button"
                    aria-label="decrement drone count"
                    disabled={droneCount <= 1}
                    onClick={() => onStepDrone(droneCount - 1)}
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[color:var(--olive)] transition-colors hover:bg-[color:var(--olive-tint)] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    −
                  </button>
                  <span className="w-5 text-center text-sm font-semibold">
                    {droneCount}
                  </span>
                  <button
                    type="button"
                    aria-label="increment drone count"
                    disabled={droneCount >= 2}
                    onClick={() => onStepDrone(droneCount + 1)}
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-[color:var(--olive)] text-white transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    +
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={!hasVideography}
                onClick={() => onToggleDrone?.()}
                aria-pressed={droneActive}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                  !hasVideography
                    ? "cursor-not-allowed border border-foreground/15 bg-white text-foreground/40"
                    : droneActive
                      ? "cursor-pointer bg-[color:var(--olive)] text-white shadow-xs hover:opacity-95"
                      : "cursor-pointer border border-[color:var(--olive)]/25 bg-white text-[color:var(--olive)] hover:bg-[color:var(--olive-tint)]"
                }`}
              >
                {droneActive ? "Added ✓" : "+ Add Drone"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Item({
  label, c, onCount, onSide, side, advanced,
}: {
  label: string;
  c: Counter;
  onCount: (n: number) => void;
  onSide: (p: Partial<Counter>) => void;
  side: Side;
  advanced?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const active = c.count > 0;
  return (
    <div
      className={`rounded-2xl border p-4 transition-all ${
        active
          ? "border-[color:var(--olive)]/40 bg-[color:var(--olive-tint)]/60"
          : "border-[color:var(--olive)]/10 bg-white"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{label}</div>
          {active && side === "both" && (
            <div className="mt-0.5 text-[11px] text-foreground/50">
              {c.brideOn && c.groomOn ? "Both sides" : c.brideOn ? "Bride only" : c.groomOn ? "Groom only" : "None"}
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1 rounded-full border border-[color:var(--olive)]/20 bg-white p-1">
          <button
            aria-label="decrement"
            onClick={() => onCount(c.count - 1)}
            className="grid h-7 w-7 place-items-center rounded-full text-[color:var(--olive)] transition-colors hover:bg-[color:var(--olive-tint)]"
          >
            −
          </button>
          <span className="w-5 text-center text-sm font-semibold">{c.count}</span>
          <button
            aria-label="increment"
            onClick={() => onCount(c.count + 1)}
            className="grid h-7 w-7 place-items-center rounded-full bg-[color:var(--olive)] text-white transition-transform hover:scale-105"
          >
            +
          </button>
        </div>
      </div>
      {advanced && active && side === "both" && (
        <div className="mt-3">
          <button
            onClick={() => setOpen((o) => !o)}
            className="text-[11px] font-medium text-[color:var(--olive)] underline-offset-2 hover:underline"
          >
            {open ? "Hide" : "Advanced customize"}
          </button>
          {open && (
            <div className="mt-2 flex flex-wrap gap-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-full border border-[color:var(--olive)]/20 bg-white px-3 py-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={c.brideOn}
                  onChange={(e) => onSide({ brideOn: e.target.checked })}
                  className="accent-[color:var(--olive)]"
                />
                Bride side
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-full border border-[color:var(--olive)]/20 bg-white px-3 py-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={c.groomOn}
                  onChange={(e) => onSide({ groomOn: e.target.checked })}
                  className="accent-[color:var(--olive)]"
                />
                Groom side
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export const galleryImages = [
  { img: g1, alt: "Traditional South Indian Bride in Golden Silk Saree - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g2, alt: "Candid Smile of Bride during Groom Ring Exchange - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g3, alt: "Elegant Couple Portrait against Floral Decor backdrop - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g4, alt: "Emotional Bidai Farewell ceremony moment - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g5, alt: "Traditional Hindu Wedding Tying Mangalsutra Ritual - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g6, alt: "Fun Outdoor Pre-Wedding Photoshoot Couple Pose - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g7, alt: "Creative Candid Shot of Bride holding Mehendi hands - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g8, alt: "Groom tying Tali on Kerala Hindu Bride wedding - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g9, alt: "Sunset silhouette pre-wedding photoshoot on beach - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g10, alt: "Candid laughter of bride and groom during vows - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g11, alt: "Modern Christian bride walking down church aisle - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g12, alt: "Traditional Kerala Bride jewelry and detailing shot - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g13, alt: "Groom styling his hair details candid photo - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g14, alt: "Happy bride and groom entry with cold fire sparks - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g15, alt: "Stolen glance of couple during marriage rituals - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g16, alt: "Elegant couple entry holding hands at reception - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g17, alt: "South Indian groom tieing the traditional knot - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g18, alt: "Candid couple portrait in a lush tea garden - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g19, alt: "Playful couple moment during outdoor post-wedding - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g20, alt: "Beautiful bride getting ready details macro shot - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g21, alt: "Bride and groom walking in outdoor forest setting - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g22, alt: "Stunning bridal portrait displaying gold jewelry - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g23, alt: "Vibrant haldi ceremony yellow color splash - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g24, alt: "Bride dancing with bridesmaids at sangeet - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g25, alt: "Romantic couple embrace during pre-wedding shoot - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g26, alt: "Candid shot of groom looking at bride adoringly - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g27, alt: "Groom applying sindoor on bride's forehead - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g28, alt: "Bride laughing during her haldi ceremony - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g29, alt: "Stunning candid couple portrait in front of heritage home - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g30, alt: "Creative lighting night couple portrait - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g31, alt: "Vibrant pre-wedding celebration couple dance - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g32, alt: "Elegant bride sitting in traditional setup - The Photocrafters", aspect: "aspect-[4/3]" },
  { img: g33, alt: "Beautiful wedding rings flat lay detail photo - The Photocrafters", aspect: "aspect-[3/4]" },
  { img: g34, alt: "Traditional wedding couple under decorated mandap - The Photocrafters", aspect: "aspect-[4/3]" }
];

export function Gallery() {
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const galleryRef = useRef<HTMLElement>(null);
  const [numCols, setNumCols] = useState(2);

  const handleNext = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setCurrentIndex((prev) => (prev !== null ? (prev + 1) % galleryImages.length : null));
  };

  const handlePrev = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setCurrentIndex((prev) => (prev !== null ? (prev - 1 + galleryImages.length) % galleryImages.length : null));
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
        setCurrentIndex((prev) => (prev !== null ? (prev + 1) % galleryImages.length : null));
      } else if (e.key === "ArrowLeft") {
        setCurrentIndex((prev) => (prev !== null ? (prev - 1 + galleryImages.length) % galleryImages.length : null));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentIndex]);

  const columns: { img: string; alt: string; aspect: string; originalIndex: number }[][] = Array.from(
    { length: numCols },
    () => []
  );
  galleryImages.forEach((item, i) => {
    columns[i % numCols].push({ ...item, originalIndex: i });
  });

  return (
    <section ref={galleryRef} id="gallery" className="mx-auto max-w-7xl px-6 py-24 sm:py-32">
      <KineticHeading className="mx-auto max-w-2xl text-center">
        <span className="text-xs font-medium uppercase tracking-[0.22em] text-[color:var(--olive)]">
          Selected work
        </span>
        <h2 className="mt-4 font-display text-4xl font-semibold sm:text-5xl">Moments, remembered.</h2>
      </KineticHeading>

      <div className={isExpanded ? "h-auto" : "max-h-[800px] sm:max-h-[1000px] overflow-hidden relative"}>
        <div className="mt-14 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5 items-start">
          {columns.map((col, colIdx) => (
            <div key={colIdx} className="flex flex-col gap-5">
              {col.map(({ img, alt, aspect, originalIndex }) => (
                <RackFocus key={originalIndex}>
                  <button
                    onClick={() => setCurrentIndex(originalIndex)}
                    className={`group block w-full overflow-hidden rounded-3xl bg-[#eef2ef] transition-transform duration-200 cursor-pointer active:scale-[0.98] ${aspect}`}
                    aria-label={alt}
                  >
                    <img
                      src={img}
                      alt={alt}
                      className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                </RackFocus>
              ))}
            </div>
          ))}
        </div>

        {!isExpanded && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex h-56 w-full flex-col items-center justify-end bg-gradient-to-t from-background via-background/85 via-55% to-transparent pb-8 sm:h-72 sm:pb-12"
          >
            <button
              onClick={() => setIsExpanded(true)}
              className="pointer-events-auto cursor-pointer rounded-full bg-[color:var(--olive)] px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[color:var(--olive)]/20 transition-transform hover:scale-105 active:scale-95"
            >
              View More Gallery
            </button>
          </div>
        )}

        {isExpanded && (
          <div className="mt-8 flex justify-center pb-4">
            <button
              onClick={handleViewLess}
              className="rounded-full bg-[color:var(--olive)] px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[color:var(--olive)]/20 transition-transform hover:scale-105 active:scale-95 cursor-pointer"
            >
              View Less ↑
            </button>
          </div>
        )}
      </div>

      {currentIndex !== null && (
        <div
          onClick={() => setCurrentIndex(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-6 backdrop-blur-sm"
        >
          {/* Close Button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setCurrentIndex(null);
            }}
            className="absolute top-4 right-4 md:top-6 md:right-6 z-[110] flex h-11 w-11 md:h-12 md:w-12 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition-all hover:bg-white/20 hover:scale-105 active:scale-95 shadow-lg border border-white/10 cursor-pointer"
            aria-label="Close lightbox"
          >
            <span className="text-xl">✕</span>
          </button>

          {/* Previous Button */}
          <button
            onClick={handlePrev}
            className="absolute left-4 md:left-6 z-[110] flex h-12 w-12 md:h-14 md:w-14 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition-all hover:bg-white/20 hover:scale-105 active:scale-95 shadow-lg border border-white/10 cursor-pointer"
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

          {/* Image container */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[85vh] w-full max-w-4xl flex items-center justify-center"
          >
            <img
              src={galleryImages[currentIndex].img}
              alt={galleryImages[currentIndex].alt}
              className="max-h-[85vh] w-full rounded-3xl object-contain select-none shadow-2xl"
              loading="lazy"
              decoding="async"
            />
          </div>

          {/* Next Button */}
          <button
            onClick={handleNext}
            className="absolute right-4 md:right-6 z-[110] flex h-12 w-12 md:h-14 md:w-14 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition-all hover:bg-white/20 hover:scale-105 active:scale-95 shadow-lg border border-white/10 cursor-pointer"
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


/* ---------- Wedding YouTube Video Highlights ---------- */
export interface WeddingHighlightVideo {
  id: string;
  url: string;
  title: string;
}

const WEDDING_HIGHLIGHT_VIDEOS: WeddingHighlightVideo[] = [
  {
    id: "yHLhcWSuEXg",
    url: "https://youtu.be/yHLhcWSuEXg",
    title: "Jins & Little | Wedding Highlights",
  },
  {
    id: "Ftwt8Ooqq74",
    url: "https://youtu.be/Ftwt8Ooqq74",
    title: "Sojan & Merin | The London Love Story",
  },
  {
    id: "fyGNK4WdxtA",
    url: "https://youtu.be/fyGNK4WdxtA",
    title: "Abi Anand & Haripriya | Wedding & Reception Highlights",
  },
];

function WeddingVideoCard({ video }: { video: WeddingHighlightVideo }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [thumbSrc, setThumbSrc] = useState(
    `https://img.youtube.com/vi/${video.id}/maxresdefault.jpg`,
  );

  return (
    <div className="group flex flex-col">
      <div className="relative aspect-video w-full overflow-hidden rounded-3xl border border-[color:var(--olive)]/12 bg-black shadow-sm transition-shadow duration-300 group-hover:shadow-xl">
        {isPlaying ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`}
            title={video.title}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="h-full w-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={() => setIsPlaying(true)}
            aria-label={`Play ${video.title}`}
            className="relative block h-full w-full cursor-pointer text-left"
          >
            <img
              src={thumbSrc}
              alt={video.title}
              loading="lazy"
              decoding="async"
              onError={() => {
                const hqUrl = `https://img.youtube.com/vi/${video.id}/hqdefault.jpg`;
                if (thumbSrc !== hqUrl) setThumbSrc(hqUrl);
              }}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-black/20 transition-colors duration-300 group-hover:bg-black/30" />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-[#3f5246] text-white shadow-xl ring-4 ring-white/25 transition-transform duration-300 group-hover:scale-110">
                <Play className="ml-0.5 h-6 w-6 fill-current" />
              </span>
            </div>
          </button>
        )}
      </div>

      <h3 className="mt-4 font-display text-base font-semibold leading-snug text-foreground sm:text-lg">
        {video.title}
      </h3>
    </div>
  );
}

export function WeddingVideoHighlights() {
  return (
    <section
      id="films"
      className="bg-[color:var(--olive-tint)]/35 py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-6">
        <KineticHeading className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-medium uppercase tracking-[0.22em] text-[color:var(--olive)]">
            Wedding Films
          </span>
          <h2 className="mt-4 font-display text-4xl font-semibold sm:text-5xl">
            Video Highlights
          </h2>
          <p className="mt-4 text-foreground/60">
            Cinematic stories woven with honest vows, laughter, and celebration.
          </p>
        </KineticHeading>

        <div className="mt-14 grid grid-cols-1 gap-8 md:grid-cols-3">
          {WEDDING_HIGHLIGHT_VIDEOS.map((video) => (
            <WeddingVideoCard key={video.id} video={video} />
          ))}
        </div>

        <div className="mt-12 text-center">
          <a
            href="https://www.youtube.com/@the.photocrafter"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-2xl border border-[#3f5246]/25 bg-white px-7 py-3.5 text-sm font-semibold text-[#3f5246] transition-all hover:bg-[#eef2ef]"
          >
            Watch More Films on YouTube →
          </a>
        </div>
      </div>
    </section>
  );
}


/* ---------- Reviews Marquee ---------- */
const REVIEWS = [
  {
    name: "ROSE anu",
    text: "I have been connecting with photocrafters since the beginning. I would strongly recommend “The Photocrafters” for all kinds of events may it be Wedding, Betrothal, Save the date, Mom to be, New born, Noolukettu, Baptism, Holy Communion, Wedding anniversaries, Birthdays etc. because of their cost friendliness and easily approachable nature. I am 100 percent satisfied with the work and dedication of people. Premium quality pictures in such short span of time and budget friendliness is what makes them different."
  },
  {
    name: "Jobin Philip",
    text: "We had an incredible experience with The Photocrafters Wedding & Events! The team is young, energetic, and absolutely brimming with creativity. They captured every special moment of our wedding beautifully, ensuring no detail was missed. The lead photographer’s skills and passion truly stand out – you can see it in the stunning photos and videos they deliver. Their ability to make everyone feel comfortable and bring out natural smiles is unmatched. Highly recommended for anyone looking to create timeless memories for their wedding or event."
  },
  {
    name: "Melbin Paul",
    text: "The frames are beautiful and the capturing is excellent - outstanding work! The crew members are very sincere and supportive. I'm completely satisfied with the work. Thank you. #photocrafters"
  },
  {
    name: "Leon Peter Varghese",
    text: "A young and professional approach to creative photography at our everyday functions 👌 Reliable for all events. ..."
  },
  {
    name: "Melwin George",
    text: "These people really know what they're doing. I have had so many experinces with the team and they never disappoint."
  },
  {
    name: "ANGEL DOMINIC",
    text: "Good work by Philip and team.... Thank you"
  }
];

const GOOGLE_REVIEWS_URL =
  "https://www.google.com/search?sca_esv=641454aca0393425&hl=en-IN&sxsrf=APpeQnvSdgLEuL-KA75xl4NQmK7NPJAgAw:1784228635286&kgmid=/g/11wbjsq3xn&q=The+Photocrafters+weddings+%26+Events&shem=epsd1,ltae,rimspwouoe&shndl=30&source=sh/x/loc/act/m1/3&kgs=70ce021c9d4deefa&utm_source=epsd1,ltae,rimspwouoe,sh/x/loc/act/m1/3#mpd=~11439739493251826943/customers/reviews&lrd=0x3b08839be9ec0819:0x1308efa187c4a0c7,1";

interface ReviewDisplayItem {
  name: string;
  text: string;
  rating: number;
  relativeTime?: string | null;
  href?: string;
}

export function Reviews({ variant = "weddings" }: { variant?: "weddings" | "cocoon" }) {
  const [reviews, setReviews] = useState<ReviewDisplayItem[]>(() =>
    REVIEWS.map((r) => ({ name: r.name, text: r.text, rating: 5 })),
  );

  useEffect(() => {
    let active = true;
    getCachedGoogleReviews()
      .then((cached) => {
        if (!active || !Array.isArray(cached) || cached.length === 0) return;
        const mapped: ReviewDisplayItem[] = cached
          .filter((r) => r.author_name?.trim() && r.text?.trim())
          .map((r) => ({
            name: r.author_name,
            text: r.text,
            rating: Math.max(1, Math.min(5, Math.round(r.rating || 5))),
            relativeTime: r.relative_time,
            href: r.author_uri || GOOGLE_REVIEWS_URL,
          }));
        if (mapped.length === 0) return;

        if (mapped.length >= 6) {
          setReviews(mapped);
          return;
        }
        const seen = new Set(mapped.map((m) => m.name.trim().toLowerCase()));
        const extras: ReviewDisplayItem[] = REVIEWS.filter(
          (fallback) => !seen.has(fallback.name.trim().toLowerCase()),
        ).map((fallback) => ({
          name: fallback.name,
          text: fallback.text,
          rating: 5,
        }));
        setReviews([...mapped, ...extras]);
      })
      .catch(() => {
        // Crash-proof fallback: keep hardcoded manual reviews silently
      });
    return () => {
      active = false;
    };
  }, []);

  const stream = [...reviews, ...reviews];
  const isCocoon = variant === "cocoon";
  return (
    <section id="reviews" className="overflow-hidden py-24 sm:py-32">
      <KineticHeading className="mx-auto max-w-2xl px-6 text-center">
        <span
          className={`text-xs font-medium uppercase tracking-[0.22em] ${
            isCocoon ? "text-[#5f7367]" : "text-[color:var(--olive)]"
          }`}
        >
          {isCocoon ? "Loved by families" : "Loved by couples"}
        </span>
        <h2
          className={`mt-4 font-display text-4xl font-semibold sm:text-5xl ${
            isCocoon ? "text-[#2c3530]" : ""
          }`}
        >
          Reviewed on Google
        </h2>
        <p className={`mt-4 ${isCocoon ? "text-[#2c3530]/65" : "text-foreground/60"}`}>
          Tap any card to read all reviews.
        </p>
      </KineticHeading>
      {/* Mobile (< md) on Cocoon: compact horizontal swipe row */}
      {isCocoon && (
        <div className="mt-10 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-5 pb-2 no-scrollbar md:hidden">
          {reviews.map((r, i) => (
            <a
              key={`mobile-${i}`}
              href={r.href || GOOGLE_REVIEWS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-[80vw] max-w-[300px] shrink-0 snap-center rounded-2xl border border-[#3f5246]/12 bg-white p-4 text-left no-underline shadow-sm"
            >
              <div className="flex items-center gap-2.5">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#eef2ef] font-display text-xs font-semibold text-[#3f5246]">
                  {r.name[0]?.toUpperCase() || "G"}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[#2c3530]">{r.name}</div>
                  <div className="flex items-center gap-1.5 text-xs text-[#f4b400]" aria-label={`${r.rating} stars`}>
                    <span>{"★".repeat(r.rating)}</span>
                    {r.relativeTime && (
                      <span className="truncate text-[10px] font-medium text-[#5f7367]">
                        · {r.relativeTime}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <p className="mt-3 line-clamp-5 text-xs leading-relaxed text-[#2c3530]/75">
                &quot;{r.text}&quot;
              </p>
            </a>
          ))}
        </div>
      )}

      <div className={`mt-14 ${isCocoon ? "hidden md:block" : "block"}`}>
        <div className="group relative">
          <div
            className={`pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r to-transparent ${
              isCocoon ? "from-[#faf8f5]" : "from-background"
            }`}
          />
          <div
            className={`pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l to-transparent ${
              isCocoon ? "from-[#faf8f5]" : "from-background"
            }`}
          />
          <div className="flex w-max animate-marquee gap-5 group-hover:[animation-play-state:paused]">
            {stream.map((r, i) => (
              <a
                key={i}
                href={r.href || GOOGLE_REVIEWS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={`block w-[340px] shrink-0 cursor-pointer rounded-3xl border bg-white p-6 text-left no-underline shadow-sm transition-shadow hover:shadow-md ${
                  isCocoon ? "border-[#3f5246]/12" : "border-[color:var(--olive)]/12"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`grid h-10 w-10 place-items-center rounded-full font-display text-sm font-semibold ${
                      isCocoon
                        ? "bg-[#eef2ef] text-[#3f5246]"
                        : "bg-[color:var(--olive-tint)] text-[color:var(--olive)]"
                    }`}
                  >
                    {r.name[0]?.toUpperCase() || "G"}
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`truncate text-sm font-semibold ${
                        isCocoon ? "text-[#2c3530]" : "text-foreground"
                      }`}
                    >
                      {r.name}
                    </div>
                    <div className="flex items-center gap-1.5 text-[#f4b400]" aria-label={`${r.rating} stars`}>
                      <span>{"★".repeat(r.rating)}</span>
                      {r.relativeTime && (
                        <span
                          className={`truncate text-[10px] font-medium ${
                            isCocoon ? "text-[#5f7367]" : "text-foreground/45"
                          }`}
                        >
                          · {r.relativeTime}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <p
                  className={`mt-4 text-sm leading-relaxed ${
                    isCocoon ? "text-[#2c3530]/75" : "text-foreground/70"
                  }`}
                >
                  &quot;{r.text}&quot;
                </p>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Other Services ---------- */
const SERVICES: {
  icon: string;
  label: string;
  cocoonTab?: string;
}[] = [
  { icon: "◐", label: "Corporate Shoots" },
  { icon: "◑", label: "Documentary Shoots" },
  { icon: "✦", label: "Birthday & Pre-Birthday", cocoonTab: "birthday" },
  { icon: "❋", label: "Maternity", cocoonTab: "maternity" },
  { icon: "❍", label: "Newborn", cocoonTab: "newborn" },
  { icon: "◊", label: "Family Portraits" },
];

export function OtherServices() {
  return (
    <section id="services" className="bg-[color:var(--olive)] py-24 text-white sm:py-32">
      <div className="mx-auto max-w-6xl px-6">
        <KineticHeading className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-medium uppercase tracking-[0.22em] text-white/60">
            Beyond weddings
          </span>
          <h2 className="mt-4 font-display text-4xl font-semibold sm:text-5xl">
            Not looking for a wedding shoot? We do more.
          </h2>
        </KineticHeading>
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s) =>
            s.cocoonTab ? (
              <Link
                key={s.label}
                to="/cocoon"
                search={{ tab: s.cocoonTab }}
                hash="packages"
                className="group flex items-center gap-4 rounded-3xl border border-white/15 bg-white/5 p-6 backdrop-blur-sm transition-all hover:bg-white/10 text-left text-white decoration-none cursor-pointer"
              >
                <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-2xl text-[color:var(--olive)] shrink-0">
                  {s.icon}
                </div>
                <div className="font-display text-lg font-medium">{s.label}</div>
              </Link>
            ) : (
              <a
                key={s.label}
                href={`https://wa.me/916282075839?text=${encodeURIComponent(`Hello! I am interested in your ${s.label} services. Can we discuss the details and pricing?`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-4 rounded-3xl border border-white/15 bg-white/5 p-6 backdrop-blur-sm transition-all hover:bg-white/10 text-left text-white decoration-none cursor-pointer"
              >
                <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-2xl text-[color:var(--olive)] shrink-0">
                  {s.icon}
                </div>
                <div className="font-display text-lg font-medium">{s.label}</div>
              </a>
            ),
          )}
        </div>
        <div className="mt-14 text-center">
          <MagneticAnchor
            href={`https://wa.me/916282075839?text=${encodeURIComponent("Hello! I would like to discuss a custom photography project with you.")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block rounded-2xl bg-white px-7 py-4 text-sm font-semibold text-[color:var(--olive)] transition-transform hover:scale-[1.02]"
          >
            Contact Us for Custom Projects →
          </MagneticAnchor>
        </div>
      </div>
    </section>
  );
}

/* ---------- Footer / Contact ---------- */
export function Footer({ variant = "weddings" }: { variant?: "weddings" | "cocoon" }) {
  const isCocoon = variant === "cocoon";
  const navigate = useNavigate();
  const logoTapTimestampsRef = useRef<number[]>([]);

  const handleLogoTripleTap = () => {
    const now = Date.now();
    const recent = logoTapTimestampsRef.current.filter((t) => now - t <= 1500);
    recent.push(now);
    logoTapTimestampsRef.current = recent;
    if (recent.length >= 3) {
      logoTapTimestampsRef.current = [];
      void navigate({ to: "/admin/galleries" });
    }
  };

  return (
    <footer
      id="contact"
      className={`border-t ${
        isCocoon
          ? "border-[#3f5246]/12 bg-[#faf8f5] pb-20 lg:pb-0"
          : "border-[color:var(--olive)]/10 bg-white"
      }`}
    >
      <div className="mx-auto max-w-6xl px-6 py-20">
        <div className="grid gap-14 lg:grid-cols-2">
          <div>
            <div
              onClick={handleLogoTripleTap}
              className="inline-flex items-center gap-3 select-none"
            >
              {isCocoon ? (
                <img
                  src={cocoonLogoAsset}
                  alt="Cocoon by The Crafters"
                  className="h-12 w-auto object-contain"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <>
                  <img
                    src={logoAsset}
                    alt="The Photocrafters Logo"
                    className="h-12 w-12 object-contain"
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="font-display text-2xl font-semibold text-[color:var(--olive)]">
                    the photocrafters
                  </span>
                </>
              )}
            </div>
            <p
              className={`mt-5 max-w-md text-sm leading-relaxed ${
                isCocoon ? "text-[#2c3530]/65" : "text-foreground/60"
              }`}
            >
              {isCocoon
                ? "Maternity, Newborn, Baptism, Holy Communion & Birthday stories across Kerala, Chennai, Bangalore, Hyderabad and Mumbai."
                : "Weddings & events across Kerala, Chennai, Bangalore, Hyderabad and Mumbai. Let's create something you'll treasure forever."}
            </p>
          </div>
          <div className="grid gap-3">
            {isCocoon && (
              <ContactLink
                href="https://www.instagram.com/thecocoo.n/"
                title="Cocoon Instagram"
                handle="@thecocoo.n"
                isCocoon
                icon={
                  <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                    <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="1.8" />
                    <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
                    <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" />
                  </svg>
                }
              />
            )}
            <ContactLink
              href="https://www.instagram.com/the.photocrafters?utm_source=ig_web_button_share_sheet&igsh=ZDNlZDc0MzIxNw=="
              title={isCocoon ? "Weddings Instagram" : "Instagram"}
              handle="@the.photocrafters"
              isCocoon={isCocoon}
              icon={
                <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                  <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="1.8" />
                  <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
                  <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" />
                </svg>
              }
            />
            <ContactLink
              href="https://wa.me/message/MMC5NYNZJ6FQN1"
              title="WhatsApp"
              handle="Chat with us instantly"
              isCocoon={isCocoon}
              icon={
                <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                  <path d="M4 20l1.6-4.2A8 8 0 1 1 8.2 18.4L4 20z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                  <path d="M9 10c.5 2 2 3.5 4 4l1.2-1.2 2.3 1.1c-.3 1.5-1.8 2.4-3.5 2.1-2.8-.5-5.3-3-5.8-5.8-.3-1.7.6-3.2 2.1-3.5l1.1 2.3L9 10z" fill="currentColor" />
                </svg>
              }
            />
            <ContactLink
              href="mailto:philipjameskarikkathra@gmail.com"
              title="Email"
              handle="philipjameskarikkathra@gmail.com"
              isCocoon={isCocoon}
              icon={
                <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                  <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M3.5 6.5l8.5 6 8.5-6" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              }
            />
          </div>
        </div>
        <div
          className={`mt-16 flex flex-col items-center justify-between gap-3 border-t pt-8 text-xs sm:flex-row ${
            isCocoon
              ? "border-[#3f5246]/10 text-[#2c3530]/55"
              : "border-[color:var(--olive)]/10 text-foreground/50"
          }`}
        >
          <div className="flex items-center gap-2">
            <span>
              © {new Date().getFullYear()}{" "}
              {isCocoon ? "Cocoon by The Crafters" : "The Photocrafters"}. All rights reserved.
            </span>
            <Link
              to="/admin/galleries"
              aria-label="Studio Admin"
              className="inline-flex items-center opacity-30 transition-opacity hover:opacity-80"
            >
              <Lock className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div>Crafted with care in South India.</div>
        </div>
      </div>
    </footer>
  );
}

function ContactLink({
  href,
  title,
  handle,
  icon,
  isCocoon = false,
}: {
  href: string;
  title: string;
  handle: string;
  icon: React.ReactNode;
  isCocoon?: boolean;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`group flex items-center gap-4 rounded-2xl border bg-white p-4 transition-all hover:-translate-y-0.5 hover:shadow-md ${
        isCocoon
          ? "border-[#3f5246]/12 hover:border-[#3f5246]/40"
          : "border-[color:var(--olive)]/12 hover:border-[color:var(--olive)]/40"
      }`}
    >
      <div
        className={`grid h-11 w-11 place-items-center rounded-xl ${
          isCocoon
            ? "bg-[#eef2ef] text-[#3f5246]"
            : "bg-[color:var(--olive-tint)] text-[color:var(--olive)]"
        }`}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <div className={`text-sm font-semibold ${isCocoon ? "text-[#2c3530]" : ""}`}>
          {title}
        </div>
        <div
          className={`truncate text-xs ${
            isCocoon ? "text-[#2c3530]/60" : "text-foreground/55"
          }`}
        >
          {handle}
        </div>
      </div>
      <div
        className={`ml-auto opacity-0 transition-opacity group-hover:opacity-100 ${
          isCocoon ? "text-[#3f5246]" : "text-[color:var(--olive)]"
        }`}
      >
        →
      </div>
    </a>
  );
}

export function CocoonSwitcherBanner() {
  const previews = [
    cocoonByCategory.Maternity[0],
    cocoonByCategory.Newborn[0],
    cocoonByCategory.Birthday[0],
  ].filter(Boolean);

  return (
    <section className="relative z-10 mx-auto max-w-7xl px-6 pt-2 pb-6 sm:pt-4">
      <RackFocus>
        <div className="relative flex flex-col justify-between gap-6 overflow-hidden rounded-3xl border border-[#c5b49b]/50 bg-[#faf8f5] p-6 shadow-sm sm:p-8 lg:flex-row lg:items-center">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            {previews.length > 0 && (
              <div className="relative z-10 flex shrink-0 items-center -space-x-3 pt-0.5">
                {previews.map((item) => (
                  <img
                    key={item.id}
                    src={item.img}
                    alt={item.alt}
                    className="h-16 w-16 rounded-full border-2 border-white object-cover object-top shadow-sm sm:h-20 sm:w-20"
                    loading="lazy"
                    decoding="async"
                  />
                ))}
              </div>
            )}
            <div>
              <img
                src={cocoonLogoAsset}
                alt="Cocoon by The Crafters"
                className="h-10 w-auto object-contain sm:h-12"
                loading="lazy"
                decoding="async"
              />
              <h2 className="mt-3 font-display text-xl font-semibold text-[#2c3530] sm:text-2xl">
                Maternity, Newborn, Baptism, Holy Communion &amp; Birthday
              </h2>
              <p className="mt-1 text-xs text-[#5f7367] sm:text-sm">
                Dedicated family &amp; child milestone collections, highlight films, and heirloom story albums.
              </p>
            </div>
          </div>
          <Link
            to="/cocoon"
            className="inline-flex shrink-0 items-center justify-center rounded-2xl bg-[#3f5246] px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#3f5246]/15 transition-transform duration-200 hover:scale-[1.02] active:scale-[0.97]"
          >
            Explore Cocoon →
          </Link>
        </div>
      </RackFocus>
    </section>
  );
}

const WEDDINGS_SECTIONS = [
  { id: "home", label: "Home" },
  { id: "packages", label: "Packages" },
  { id: "builder", label: "Custom Quote" },
  { id: "gallery", label: "Gallery" },
  { id: "films", label: "Films" },
  { id: "reviews", label: "Reviews" },
  { id: "services", label: "Services" },
  { id: "contact", label: "Contact" },
];

/* ---------- Page ---------- */
function Landing() {
  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <Header />
      <SectionNavDots sections={WEDDINGS_SECTIONS} />
      <main>
        <Hero />
        <CocoonSwitcherBanner />
        <Packages />
        <Builder />
        <Gallery />
        <WeddingVideoHighlights />
        <Reviews />
        <OtherServices />
      </main>
      <Footer />
    </div>
  );
}
