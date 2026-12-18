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

const FILM_GRAIN_DATA_URI =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220' viewBox='0 0 220 220'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%25' height='100%25' filter='url(%23g)'/></svg>\")";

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

export function useIsFinePointer(): boolean {
  const [isFine, setIsFine] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine)");
    setIsFine(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsFine(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return isFine;
}

/* ---------- Scroll Progress, Film Grain, Ambient Glow, Inertia & Back-to-Top ---------- */
export function GlobalMotionChrome() {
  const progressRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const isFinePointer = useIsFinePointer();

  // Single rAF-throttled scroll progress + glow drift + Back-to-Top visibility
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

      if (glowRef.current && !reducedMotion) {
        const x = (progress - 0.5) * 140;
        const y = Math.sin(progress * Math.PI) * 90;
        const scale = 1 + progress * 0.14;
        glowRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      }

      setShowTopBtn(progress > 0.5 && scrollY > 500);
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
  }, [reducedMotion]);

  // Lightweight desktop inertia scrolling (preserves native touch on mobile & nested scrollboxes)
  useEffect(() => {
    if (reducedMotion || !isFinePointer) return;
    if ("ontouchstart" in window && navigator.maxTouchPoints > 0 && window.innerWidth < 1024) {
      return;
    }

    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let rafId = 0;
    let isAnimating = false;
    const prevBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = "auto";

    const hasScrollableAncestor = (el: HTMLElement | null): boolean => {
      let node = el;
      while (node && node !== document.body && node !== document.documentElement) {
        const style = window.getComputedStyle(node);
        const overflowY = style.overflowY;
        if (
          (overflowY === "auto" || overflowY === "scroll") &&
          node.scrollHeight > node.clientHeight + 2
        ) {
          return true;
        }
        node = node.parentElement;
      }
      return false;
    };

    const step = () => {
      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.6) {
        window.scrollTo(0, targetY);
        currentY = targetY;
        isAnimating = false;
        rafId = 0;
        return;
      }
      currentY += diff * 0.14;
      window.scrollTo(0, currentY);
      rafId = window.requestAnimationFrame(step);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      if (e.deltaMode !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "TEXTAREA" || target.tagName === "SELECT")) {
        return;
      }
      if (hasScrollableAncestor(target)) return;

      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      if (maxScroll <= 0) return;

      e.preventDefault();
      if (!isAnimating) {
        currentY = window.scrollY;
        targetY = currentY;
      }
      targetY = Math.max(0, Math.min(maxScroll, targetY + e.deltaY));
      if (!isAnimating) {
        isAnimating = true;
        rafId = window.requestAnimationFrame(step);
      }
    };

    const onNativeScroll = () => {
      if (!isAnimating) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onNativeScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      document.documentElement.style.scrollBehavior = prevBehavior;
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onNativeScroll);
    };
  }, [isFinePointer, reducedMotion]);

  return (
    <>
      {/* 2px Razor-Thin Top Scroll Progress Line */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[2px] bg-transparent"
      >
        <div
          ref={progressRef}
          className="h-full w-full origin-left bg-[#3f5246] will-change-transform"
          style={{ transform: "scaleX(0)" }}
        />
      </div>

      {/* Subtle Ambient Film Grain Overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[90] opacity-[0.025]"
        style={{
          backgroundImage: FILM_GRAIN_DATA_URI,
          backgroundRepeat: "repeat",
          backgroundSize: "220px 220px",
        }}
      />

      {/* Soft Breathing Ambient Radial Olive Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          ref={glowRef}
          className="absolute -top-32 left-1/2 h-[640px] w-[640px] -translate-x-1/2 rounded-full opacity-[0.05] will-change-transform"
          style={{
            background:
              "radial-gradient(circle, #3f5246 0%, rgba(80,100,89,0.45) 45%, transparent 72%)",
          }}
        />
      </div>

      {/* Subtle Frosted Back-to-Top Pill */}
      <button
        type="button"
        aria-label="Back to top"
        onClick={() =>
          window.scrollTo({
            top: 0,
            behavior: reducedMotion ? "auto" : "smooth",
          })
        }
        className={`fixed bottom-5 right-5 z-40 grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-[#3f5246]/20 bg-white/80 text-[#3f5246] shadow-md backdrop-blur-md transition-all duration-300 hover:bg-white active:scale-[0.97] ${
          showTopBtn
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-3 opacity-0"
        }`}
      >
        <ArrowUp className="h-4 w-4" />
      </button>
    </>
  );
}

/* ---------- Custom Desktop "View" Cursor Over Photo Cards ---------- */
export function ViewCursor() {
  const isFinePointer = useIsFinePointer();
  const reducedMotion = usePrefersReducedMotion();
  const pillRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isFinePointer || reducedMotion) return;

    let mouseX = -100;
    let mouseY = -100;
    let currX = -100;
    let currY = -100;
    let rafId = 0;

    const tick = () => {
      currX += (mouseX - currX) * 0.24;
      currY += (mouseY - currY) * 0.24;
      if (pillRef.current) {
        pillRef.current.style.transform = `translate3d(${(currX + 14).toFixed(1)}px, ${(currY + 14).toFixed(1)}px, 0)`;
      }
      if (Math.abs(mouseX - currX) > 0.4 || Math.abs(mouseY - currY) > 0.4) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") {
        setVisible(false);
        return;
      }
      mouseX = e.clientX;
      mouseY = e.clientY;
      const target = e.target as HTMLElement | null;
      const overCard = Boolean(target?.closest("[data-view-cursor='true']"));
      setVisible(overCard);
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onLeaveWindow = () => setVisible(false);

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onLeaveWindow);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onLeaveWindow);
    };
  }, [isFinePointer, reducedMotion]);

  if (!isFinePointer || reducedMotion) return null;

  return (
    <div
      ref={pillRef}
      aria-hidden="true"
      className={`pointer-events-none fixed left-0 top-0 z-[95] rounded-full border border-white/25 bg-[#2c3530]/80 px-3 py-1 text-[11px] font-semibold tracking-wide text-white shadow-lg backdrop-blur-md transition-opacity duration-200 will-change-transform ${
        visible ? "opacity-100 scale-100" : "opacity-0 scale-90"
      }`}
    >
      View
    </div>
  );
}

/* ---------- Rack-Focus Photo Reveal (~650ms blur -> crisp focus) ---------- */
export function RackFocus({
  children,
  className = "",
  delayMs = 0,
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
      { threshold: 0.06, rootMargin: "0px 0px -24px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reducedMotion]);

  return (
    <div
      ref={ref}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`transition-[opacity,transform,filter] duration-[650ms] ease-out will-change-[opacity,transform,filter] ${
        inView || reducedMotion
          ? "scale-100 opacity-100 blur-0"
          : "scale-[1.03] opacity-40 blur-[7px]"
      } ${className}`}
    >
      {children}
    </div>
  );
}

/* ---------- Gentle Kinetic Heading Rise + Fade ---------- */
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
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reducedMotion]);

  return (
    <div
      ref={ref}
      className={`transition-[opacity,transform] duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[opacity,transform] ${
        inView || reducedMotion
          ? "translate-y-0 opacity-100"
          : "translate-y-5 opacity-30"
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

/* ---------- Magnetic Hover Pull Hook + Wrappers ---------- */
export function useMagneticPull(strength = 4) {
  const ref = useRef<HTMLElement | null>(null);
  const isFinePointer = useIsFinePointer();
  const reducedMotion = usePrefersReducedMotion();

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!isFinePointer || reducedMotion || e.pointerType !== "mouse") return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `translate3d(${(relX * strength * 2).toFixed(2)}px, ${(relY * strength * 2).toFixed(2)}px, 0)`;
  };

  const onPointerLeave = () => {
    const el = ref.current;
    if (el) {
      el.style.transform = "translate3d(0px, 0px, 0px)";
    }
  };

  return { ref, onPointerMove, onPointerLeave };
}

export function MagneticButton({
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { ref, onPointerMove, onPointerLeave } = useMagneticPull(4);
  return (
    <button
      ref={ref as React.RefObject<HTMLButtonElement>}
      onPointerMove={(e) => {
        onPointerMove(e);
        props.onPointerMove?.(e);
      }}
      onPointerLeave={(e) => {
        onPointerLeave();
        props.onPointerLeave?.(e);
      }}
      {...props}
      className={`transition-transform duration-200 ease-out active:scale-[0.97] ${className}`}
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
  const { ref, onPointerMove, onPointerLeave } = useMagneticPull(4);
  return (
    <a
      ref={ref as React.RefObject<HTMLAnchorElement>}
      onPointerMove={(e) => {
        onPointerMove(e);
        props.onPointerMove?.(e);
      }}
      onPointerLeave={(e) => {
        onPointerLeave();
        props.onPointerLeave?.(e);
      }}
      {...props}
      className={`transition-transform duration-200 ease-out active:scale-[0.97] ${className}`}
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
            className={`relative z-10 inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-200 sm:px-4 sm:py-2 sm:text-sm ${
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

/* ---------- Velocity-Aware Marquee Track ---------- */
export function VelocityMarquee({
  children,
  baseSpeedPxPerSec = 36,
  className = "",
}: {
  children: ReactNode;
  baseSpeedPxPerSec?: number;
  className?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion) return;
    const track = trackRef.current;
    if (!track) return;

    let offset = 0;
    let lastTime = performance.now();
    let lastScrollY = window.scrollY;
    let velocityBoost = 0;
    let rafId = 0;

    const onScroll = () => {
      const currY = window.scrollY;
      const delta = currY - lastScrollY;
      lastScrollY = currY;
      velocityBoost = Math.max(-180, Math.min(260, delta * 3.5));
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!pausedRef.current) {
        const halfWidth = track.scrollWidth / 2;
        if (halfWidth > 0) {
          const speed = baseSpeedPxPerSec + velocityBoost;
          offset += speed * dt;
          if (offset >= halfWidth) offset -= halfWidth;
          if (offset < 0) offset += halfWidth;
          track.style.transform = `translate3d(${-offset.toFixed(2)}px, 0, 0)`;
        }
      }

      velocityBoost *= 0.92;
      if (Math.abs(velocityBoost) < 0.2) velocityBoost = 0;
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.cancelAnimationFrame(rafId);
    };
  }, [baseSpeedPxPerSec, reducedMotion]);

  return (
    <div
      className={`overflow-hidden ${className}`}
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
    >
      <div
        ref={trackRef}
        className="flex w-max will-change-transform"
      >
        {children}
      </div>
    </div>
  );
}

/* ---------- Minimal Highlight Locations & Stats Ticker Strip ---------- */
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
      className={`border-y py-3 ${
        isCocoon
          ? "border-[#3f5246]/10 bg-[#eef2ef]/55 text-[#3f5246]"
          : "border-[color:var(--olive)]/10 bg-[#f4f6f4]/80 text-[color:var(--olive)]"
      }`}
    >
      <VelocityMarquee baseSpeedPxPerSec={34}>
        {stream.map((item, idx) => (
          <span
            key={`${item}-${idx}`}
            className="inline-flex shrink-0 items-center gap-4 px-4 text-[11px] font-semibold uppercase tracking-[0.2em]"
          >
            <span>{item}</span>
            <span className="h-1 w-1 rounded-full bg-[#c5b49b]" />
          </span>
        ))}
      </VelocityMarquee>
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
            <span className="pointer-events-none translate-x-1 rounded-full border border-[#3f5246]/15 bg-white/90 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#2c3530] opacity-0 shadow-xs backdrop-blur-sm transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100">
              {s.label}
            </span>
            <span
              className={`block rounded-full transition-all duration-300 ${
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

/* ---------- Ambient Background Tone Morphing Layer ---------- */
export function AmbientToneCanvas({
  stops,
}: {
  stops: [string, string, string];
}) {
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;
    const update = () => {
      rafId = 0;
      const el = layerRef.current;
      if (!el) return;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      const p = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      if (p < 0.38) {
        el.style.backgroundColor = stops[0];
      } else if (p < 0.82) {
        el.style.backgroundColor = stops[1];
      } else {
        el.style.backgroundColor = stops[2];
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, [stops]);

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 transition-colors duration-700 ease-out"
      style={{ backgroundColor: stops[0] }}
    />
  );
}

/* ---------- Subtle Desktop Sticky Section Deck Scale-Down ---------- */
export function DesktopSectionDeck({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion) return;
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const el = ref.current;
      if (!el) return;
      if (window.innerWidth < 768) {
        el.style.transform = "";
        el.style.opacity = "";
        return;
      }
      const rect = el.getBoundingClientRect();
      // Gently scale down (1 -> 0.97) & fade (1 -> 0.9) only as cards scroll past top edge
      if (rect.top < 72 && rect.bottom > 120) {
        const passed = Math.min(1, Math.max(0, (72 - rect.top) / Math.max(260, rect.height * 0.7)));
        const scale = 1 - passed * 0.03;
        const opacity = 1 - passed * 0.1;
        el.style.transform = `scale(${scale.toFixed(4)})`;
        el.style.opacity = opacity.toFixed(3);
      } else {
        el.style.transform = "scale(1)";
        el.style.opacity = "1";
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
  }, [reducedMotion]);

  return (
    <div
      ref={ref}
      className={`origin-top transition-[transform,opacity] duration-150 ease-out will-change-[transform,opacity] ${className}`}
    >
      {children}
    </div>
  );
}
