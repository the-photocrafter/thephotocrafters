import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { ArrowUp } from "lucide-react";

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

/* ---------- Lightweight Scroll Progress Bar & Back-to-Top (Zero JS Scroll Hijacking) ---------- */
export function GlobalMotionChrome({
  showBackToTop = true,
}: {
  showBackToTop?: boolean;
}) {
  const progressRef = useRef<HTMLDivElement>(null);
  const lastShowRef = useRef(false);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  // Razor-thin 2px top progress bar via direct DOM transform; Back-to-Top toggles only on threshold crossing
  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      const progress = Math.max(0, Math.min(1, scrollY / maxScroll));

      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${progress})`;
      }

      if (showBackToTop) {
        const shouldShow = progress > 0.5 && scrollY > 500;
        if (shouldShow !== lastShowRef.current) {
          lastShowRef.current = shouldShow;
          setShowTopBtn(shouldShow);
        }
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [showBackToTop]);

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[2px] bg-transparent"
      >
        <div
          ref={progressRef}
          className="h-full w-full origin-left bg-[#3f5246]"
          style={{ transform: "scaleX(0)" }}
        />
      </div>

      {showBackToTop && (
        <button
          type="button"
          aria-label="Back to top"
          onClick={() =>
            window.scrollTo({
              top: 0,
              behavior: reducedMotion ? "auto" : "smooth",
            })
          }
          className={`fixed bottom-5 right-5 z-40 grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-[#3f5246]/20 bg-white/90 text-[#3f5246] shadow-md transition-all duration-200 hover:bg-white active:scale-[0.97] ${
            showTopBtn
              ? "translate-y-0 opacity-100"
              : "pointer-events-none translate-y-3 opacity-0"
          }`}
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}
    </>
  );
}

/* ---------- Pure GPU Fade + Settle Photo Reveal (Zero filter: blur) ---------- */
export function RackFocus({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (reducedMotion) {
      setInView(true);
      return;
    }
    const el = ref.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.05, rootMargin: "0px 0px -16px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reducedMotion]);

  return (
    <div
      ref={ref}
      className={`transition-[opacity,transform] duration-[350ms] ease-out ${
        inView || reducedMotion
          ? "translate-y-0 opacity-100"
          : "translate-y-3 opacity-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}

/* ---------- One-Shot Kinetic Heading Rise + Fade ---------- */
export function KineticHeading({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (reducedMotion) {
      setInView(true);
      return;
    }
    const el = ref.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.1 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reducedMotion]);

  return (
    <div
      ref={ref}
      className={`transition-[opacity,transform] duration-500 ease-out ${
        inView || reducedMotion
          ? "translate-y-0 opacity-100"
          : "translate-y-4 opacity-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}

/* ---------- One-Time Smooth Count-Up (~1.2s) ---------- */
export function CountUpNumber({
  end,
  start = 0,
  durationMs = 1200,
  suffix = "",
  prefix = "",
}: {
  end: number;
  start?: number;
  durationMs?: number;
  suffix?: string;
  prefix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [value, setValue] = useState(end);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (reducedMotion) {
      setValue(end);
      return;
    }
    const el = ref.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || hasAnimatedRef.current) return;
        hasAnimatedRef.current = true;
        io.disconnect();

        const startTime = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - startTime) / durationMs);
          const eased = 1 - Math.pow(1 - t, 3);
          setValue(Math.round(start + (end - start) * eased));
          if (t < 1) {
            window.requestAnimationFrame(tick);
          } else {
            setValue(end);
          }
        };
        setValue(start);
        window.requestAnimationFrame(tick);
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [durationMs, end, reducedMotion, start]);

  return (
    <span ref={ref}>
      {prefix}
      {value}
      {suffix}
    </span>
  );
}

/* ---------- Crisp Press Feedback Buttons / Anchors (Zero pointermove JS overhead) ---------- */
export function MagneticButton({
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`transition-transform duration-150 ease-out active:scale-[0.97] ${className}`}
    >
      {children}
    </button>
  );
}

export function MagneticAnchor({
  className = "",
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      {...props}
      className={`transition-transform duration-150 ease-out active:scale-[0.97] ${className}`}
    >
      {children}
    </a>
  );
}

/* ---------- Sliding-Pill Tab List ---------- */
export interface SlidingTabItem {
  id: string;
  label: string;
  badge?: string;
  accent?: "olive" | "rose";
}

export function SlidingPillTabs({
  tabs,
  activeId,
  onChange,
  className = "",
}: {
  tabs: SlidingTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    visible: boolean;
    accent: "olive" | "rose";
  }>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    visible: false,
    accent: "olive",
  });

  const measure = () => {
    const container = containerRef.current;
    const activeBtn = btnRefs.current[activeId];
    if (!container || !activeBtn) return;
    const tabItem = tabs.find((t) => t.id === activeId);
    setIndicator({
      left: activeBtn.offsetLeft,
      top: activeBtn.offsetTop,
      width: activeBtn.offsetWidth,
      height: activeBtn.offsetHeight,
      visible: true,
      accent: tabItem?.accent === "rose" ? "rose" : "olive",
    });
  };

  useLayoutEffect(() => {
    measure();
  }, [activeId, tabs]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    return () => ro.disconnect();
  }, [activeId, tabs]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {indicator.visible && (
        <span
          aria-hidden="true"
          style={{
            transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
            width: `${indicator.width}px`,
            height: `${indicator.height}px`,
          }}
          className={`pointer-events-none absolute left-0 top-0 rounded-full shadow-sm transition-all duration-300 ease-out ${
            indicator.accent === "rose" ? "bg-rose-600" : "bg-[#3f5246]"
          }`}
        />
      )}

      {tabs.map((tab) => {
        const isActive = tab.id === activeId;
        const isRose = tab.accent === "rose";
        return (
          <button
            key={tab.id}
            ref={(el) => {
              btnRefs.current[tab.id] = el;
            }}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`relative z-10 inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-200 sm:min-h-[38px] sm:px-4 sm:py-2 sm:text-sm ${
              isActive
                ? "text-white"
                : isRose
                  ? "border border-rose-200 bg-rose-50/80 text-rose-700 hover:border-rose-300"
                  : "border border-[#3f5246]/18 bg-white/80 text-[#2c3530]/80 hover:border-[#3f5246]/40 hover:bg-[#eef2ef]/60"
            }`}
          >
            <span>{tab.label}</span>
            {tab.badge && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide ${
                  isActive
                    ? "bg-[#c5b49b] text-[#2c3530]"
                    : "bg-[#c5b49b]/35 text-[#2c3530]"
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Pure CSS Compositor Marquee Ticker ---------- */
const TICKER_ITEMS = [
  "Est. 2020",
  "100+ Weddings",
  "Alappuzha & Kainakary",
  "Kochi & Kerala",
  "Chennai",
  "Bangalore",
  "Hyderabad",
  "Mumbai",
  "Candid Photography & Cinema Films",
  "Cocoon by The Crafters",
];

export function BrandMarqueeTicker({
  variant = "weddings",
}: {
  variant?: "weddings" | "cocoon";
}) {
  const isCocoon = variant === "cocoon";
  const stream = [...TICKER_ITEMS, ...TICKER_ITEMS];
  return (
    <div
      aria-label="Studio locations and highlights"
      className={`group overflow-hidden border-y py-3 ${
        isCocoon
          ? "border-[#3f5246]/10 bg-[#eef2ef]/55 text-[#3f5246]"
          : "border-[color:var(--olive)]/10 bg-[#f4f6f4]/80 text-[color:var(--olive)]"
      }`}
    >
      <div className="flex w-max animate-marquee group-hover:[animation-play-state:paused]">
        {stream.map((item, idx) => (
          <span
            key={`${item}-${idx}`}
            className="inline-flex shrink-0 items-center gap-4 px-4 text-[11px] font-semibold uppercase tracking-[0.2em]"
          >
            <span>{item}</span>
            <span className="h-1 w-1 rounded-full bg-[#c5b49b]" />
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------- Discreet Minimal Desktop Section Indicator Dots ---------- */
export function SectionNavDots({
  sections,
}: {
  sections: { id: string; label: string }[];
}) {
  const [activeId, setActiveId] = useState(sections[0]?.id ?? "home");

  useEffect(() => {
    const els = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (els.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target?.id) {
          setActiveId(visible.target.id);
        }
      },
      { rootMargin: "-30% 0px -45% 0px", threshold: [0.1, 0.35, 0.6] },
    );

    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  return (
    <nav
      aria-label="Page sections"
      className="fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-end gap-2.5 xl:flex"
    >
      {sections.map((s) => {
        const isActive = s.id === activeId;
        return (
          <button
            key={s.id}
            type="button"
            aria-label={`Jump to ${s.label}`}
            onClick={() => {
              document
                .getElementById(s.id)
                ?.scrollIntoView({ behavior: "smooth" });
            }}
            className="group flex cursor-pointer items-center gap-2 py-0.5"
          >
            <span className="pointer-events-none translate-x-1 rounded-full border border-[#3f5246]/15 bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#2c3530] opacity-0 shadow-xs transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100">
              {s.label}
            </span>
            <span
              className={`block rounded-full transition-all duration-200 ${
                isActive
                  ? "h-2.5 w-2.5 bg-[#3f5246] ring-3 ring-[#3f5246]/20"
                  : "h-1.5 w-1.5 bg-[#3f5246]/30 group-hover:bg-[#3f5246]/65"
              }`}
            />
          </button>
        );
      })}
    </nav>
  );
}
