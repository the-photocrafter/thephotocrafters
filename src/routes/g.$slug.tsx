import { createFileRoute, Link, useLoaderData } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Heart,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import logoAsset from "@/assets/logo.png";
import cocoonLogoAsset from "@/assets/cocoon/cocoon-logo.png";
import type {
  DriveGalleryPhoto,
  PublicGalleryResponse,
} from "@/lib/galleryHelpers";
import {
  getPublicGallery,
  saveGallerySelection,
} from "@/lib/galleryServerFns";

const DEFAULT_STUDIO_WHATSAPP = "916282075839";
const rawStudioWhatsApp = import.meta.env.VITE_STUDIO_WHATSAPP_NUMBER;
const STUDIO_WHATSAPP_NUMBER =
  typeof rawStudioWhatsApp === "string" &&
  rawStudioWhatsApp.replace(/\D/g, "").length >= 10
    ? rawStudioWhatsApp.replace(/\D/g, "")
    : DEFAULT_STUDIO_WHATSAPP;

export const Route = createFileRoute("/g/$slug")({
  loader: async ({ params }) => {
    return await getPublicGallery({ data: { slug: params.slug } });
  },
  head: ({ loaderData, params }) => {
    const metaInfo =
      loaderData && "meta" in loaderData && loaderData.meta
        ? loaderData.meta
        : undefined;
    const isCocoonBrand = metaInfo?.brand === "cocoon";
    const title = metaInfo
      ? `${metaInfo.client_name} | ${
          isCocoonBrand
            ? "Cocoon by The Crafters"
            : "Gallery by The Photocrafters"
        }`
      : "Private Client Gallery | Gallery by The Photocrafters";

    const formattedDate = formatEventDate(metaInfo?.event_date);
    const description = formattedDate
      ? `Relive the beautiful moments from ${formattedDate}. Tap to view your private gallery, download your favourite frames, and shortlist photos for your album.`
      : "Tap to view your private gallery, download your favourite frames, and shortlist photos for your album.";

    const ogImage =
      metaInfo?.og_image_url ??
      (isCocoonBrand
        ? "https://www.photocrafters.in/og-cocoon.jpg"
        : "https://www.photocrafters.in/og-weddings.jpg");
    const pageUrl = `https://www.photocrafters.in/g/${metaInfo?.slug ?? params.slug}`;

    return {
      meta: [
        { title },
        { name: "robots", content: "noindex, nofollow" },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: pageUrl },
        { property: "og:image", content: ogImage },
        { property: "og:image:secure_url", content: ogImage },
        { property: "og:image:type", content: "image/jpeg" },
        {
          property: "og:image:width",
          content: String(metaInfo?.og_image_width ?? 1200),
        },
        {
          property: "og:image:height",
          content: String(metaInfo?.og_image_height ?? 800),
        },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: ogImage },
      ],
    };
  },
  component: ClientGalleryPage,
});

function formatEventDate(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function DriveImage({
  src,
  fallbackSrc,
  alt,
  className,
  loading = "lazy",
}: {
  src: string;
  fallbackSrc: string;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
}) {
  const [currentSrc, setCurrentSrc] = useState(src);

  useEffect(() => {
    setCurrentSrc(src);
  }, [src]);

  return (
    <img
      src={currentSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        if (currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        }
      }}
      className={className}
    />
  );
}

function ClientGalleryPage() {
  const { slug } = Route.useParams();
  const initialData = useLoaderData({ from: "/g/$slug" });
  const [galleryState, setGalleryState] =
    useState<PublicGalleryResponse>(initialData);

  const [pinInput, setPinInput] = useState("");
  const [pinLoading, setPinLoading] = useState(false);

  const [activeCategoryId, setActiveCategoryId] = useState<string>("all");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [copiedFilenames, setCopiedFilenames] = useState(false);
  const [savingSelection, setSavingSelection] = useState(false);
  const [selectionStatus, setSelectionStatus] = useState<{
    type: "saved" | "error";
    text: string;
  } | null>(null);

  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setGalleryState(initialData);
    setActiveCategoryId("all");
    setLightboxIndex(null);
  }, [initialData]);

  // Auto-unlock from sessionStorage if the client already entered the PIN in this session
  useEffect(() => {
    if (galleryState.status !== "pin_required") return;
    const savedPin = window.sessionStorage.getItem(`tp_gallery_pin_${slug}`);
    if (!savedPin) return;
    setPinLoading(true);
    getPublicGallery({ data: { slug, pin: savedPin } })
      .then((res) => {
        if (res.status === "ok") {
          setGalleryState(res);
        } else {
          window.sessionStorage.removeItem(`tp_gallery_pin_${slug}`);
        }
      })
      .finally(() => setPinLoading(false));
  }, [galleryState.status, slug]);

  // Restore saved heart selections per gallery slug
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(`tp_gallery_favs_${slug}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setFavoriteIds(parsed.filter((x): x is string => typeof x === "string"));
        }
      }
    } catch {
      // Ignore storage error
    }
  }, [slug]);

  const updateFavorites = useCallback(
    (updater: (prev: string[]) => string[]) => {
      setFavoriteIds((prev) => {
        const next = updater(prev);
        try {
          window.localStorage.setItem(
            `tp_gallery_favs_${slug}`,
            JSON.stringify(next),
          );
        } catch {
          // Ignore storage error
        }
        return next;
      });
    },
    [slug],
  );

  const toggleFavorite = useCallback(
    (photoId: string) => {
      updateFavorites((prev) =>
        prev.includes(photoId)
          ? prev.filter((id) => id !== photoId)
          : [...prev, photoId],
      );
    },
    [updateFavorites],
  );

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim()) return;
    setPinLoading(true);
    try {
      const res = await getPublicGallery({ data: { slug, pin: pinInput } });
      if (res.status === "ok") {
        window.sessionStorage.setItem(`tp_gallery_pin_${slug}`, pinInput.trim());
      }
      setGalleryState(res);
    } finally {
      setPinLoading(false);
    }
  };

  const brand =
    "meta" in galleryState && galleryState.meta?.brand === "cocoon"
      ? "cocoon"
      : "weddings";
  const isCocoon = brand === "cocoon";

  const photos = galleryState.status === "ok" ? galleryState.photos : [];
  const categories =
    galleryState.status === "ok" ? galleryState.categories : [];

  const visiblePhotos = useMemo(() => {
    if (activeCategoryId === "all") return photos;
    if (activeCategoryId === "favorites") {
      return photos.filter((p) => favoriteIds.includes(p.id));
    }
    return photos.filter((p) => p.categoryId === activeCategoryId);
  }, [photos, activeCategoryId, favoriteIds]);

  const favoritePhotos = useMemo(
    () => photos.filter((p) => favoriteIds.includes(p.id)),
    [photos, favoriteIds],
  );

  const activeLightboxPhoto: DriveGalleryPhoto | null =
    lightboxIndex !== null ? visiblePhotos[lightboxIndex] ?? null : null;

  const goToNextPhoto = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null || visiblePhotos.length === 0) return null;
      return (prev + 1) % visiblePhotos.length;
    });
  }, [visiblePhotos.length]);

  const goToPrevPhoto = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null || visiblePhotos.length === 0) return null;
      return (prev - 1 + visiblePhotos.length) % visiblePhotos.length;
    });
  }, [visiblePhotos.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIndex(null);
      } else if (e.key === "ArrowRight") {
        goToNextPhoto();
      } else if (e.key === "ArrowLeft") {
        goToPrevPhoto();
      } else if (
        (e.key === "f" || e.key === "F") &&
        visiblePhotos[lightboxIndex]
      ) {
        toggleFavorite(visiblePhotos[lightboxIndex].id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    lightboxIndex,
    goToNextPhoto,
    goToPrevPhoto,
    visiblePhotos,
    toggleFavorite,
  ]);

  const handleSendWhatsAppSelection = async () => {
    if (
      favoritePhotos.length === 0 ||
      galleryState.status !== "ok" ||
      savingSelection
    ) {
      return;
    }

    setSavingSelection(true);
    setSelectionStatus(null);

    try {
      await saveGallerySelection({
        data: {
          galleryId: galleryState.meta.gallery_id,
          slug: galleryState.meta.slug,
          clientName: galleryState.meta.client_name,
          selectedFiles: favoritePhotos.map((p) => ({
            id: p.id,
            name: p.name,
            folder: p.category,
          })),
        },
      });
      setSelectionStatus({
        type: "saved",
        text: "Your selection has been saved for the studio!",
      });
    } catch (err) {
      setSelectionStatus({
        type: "error",
        text:
          err instanceof Error
            ? `Saved locally — WhatsApp opened (${err.message})`
            : "WhatsApp opened.",
      });
    } finally {
      setSavingSelection(false);
    }

    const lines = favoritePhotos.map(
      (p, i) => `${i + 1}. ${p.name} (${p.category})`,
    );
    const galleryUrl =
      typeof window !== "undefined"
        ? window.location.href
        : `https://www.photocrafters.in/g/${slug}`;

    const message = `Hello ${
      isCocoon ? "Cocoon by The Crafters" : "The Photocrafters"
    }! Here is our album photo selection for *${
      galleryState.meta.client_name
    }* (${favoritePhotos.length} photos):

${lines.join("\n")}

Gallery Link: ${galleryUrl}`;

    const waUrl = `https://wa.me/${STUDIO_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
    const opened = window.open(waUrl, "_blank", "noopener,noreferrer");
    if (!opened) {
      window.location.href = waUrl;
    }
  };

  const handleCopyFilenames = async () => {
    if (favoritePhotos.length === 0) return;
    const text = favoritePhotos.map((p) => p.name).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFilenames(true);
      setTimeout(() => setCopiedFilenames(false), 2000);
    } catch {
      window.prompt("Copy selected filenames:", text);
    }
  };

  /* ---------- Not Found State ---------- */
  if (galleryState.status === "not_found") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf8f5] px-6 text-center text-[#2c3530]">
        <img
          src={logoAsset}
          alt="The Photocrafters"
          className="h-12 w-12 object-contain"
        />
        <h1 className="mt-6 font-display text-3xl font-semibold">
          Gallery Not Found
        </h1>
        <p className="mt-2 max-w-md text-sm text-[#2c3530]/65">
          We couldn&apos;t find a client gallery at <code className="font-mono">/g/{slug}</code>. Please check the link shared by our studio.
        </p>
        <Link
          to="/"
          className="mt-6 rounded-2xl bg-[#3f5246] px-6 py-3 text-sm font-semibold text-white"
        >
          Visit The Photocrafters →
        </Link>
      </div>
    );
  }

  /* ---------- Error State ---------- */
  if (galleryState.status === "error") {
    return (
      <div
        className={`flex min-h-screen flex-col items-center justify-center px-6 text-center ${
          isCocoon ? "bg-[#faf8f5] text-[#2c3530]" : "bg-[#f6f7f5] text-[#2c3530]"
        }`}
      >
        <img
          src={isCocoon ? cocoonLogoAsset : logoAsset}
          alt={isCocoon ? "Cocoon by The Crafters" : "The Photocrafters"}
          className="h-12 w-auto object-contain"
        />
        <h1 className="mt-6 font-display text-2xl font-semibold sm:text-3xl">
          {galleryState.meta?.client_name ?? "Gallery Temporarily Unavailable"}
        </h1>
        <p className="mt-3 max-w-md rounded-2xl border border-[#3f5246]/15 bg-white px-5 py-4 text-sm text-[#2c3530]/75">
          {galleryState.message}
        </p>
        <Link
          to={isCocoon ? "/cocoon" : "/"}
          className="mt-6 rounded-2xl bg-[#3f5246] px-6 py-3 text-sm font-semibold text-white"
        >
          Back to Home →
        </Link>
      </div>
    );
  }

  /* ---------- PIN Entry Screen ---------- */
  if (galleryState.status === "pin_required") {
    const formattedDate = formatEventDate(galleryState.meta.event_date);

    return (
      <div
        className={`flex min-h-screen items-center justify-center px-4 py-12 ${
          isCocoon
            ? "bg-[#faf8f5] text-[#2c3530]"
            : "bg-[#f6f7f5] text-[#2c3530]"
        }`}
      >
        <div className="w-full max-w-md rounded-3xl border border-[#3f5246]/15 bg-white p-8 text-center shadow-xl shadow-[#3f5246]/8 sm:p-10">
          <div className="flex justify-center">
            {isCocoon ? (
              <img
                src={cocoonLogoAsset}
                alt="Cocoon by The Crafters"
                className="h-11 w-auto object-contain"
              />
            ) : (
              <div className="flex items-center gap-2.5">
                <img
                  src={logoAsset}
                  alt="The Photocrafters"
                  className="h-10 w-10 object-contain"
                />
                <span className="font-display text-xl font-semibold text-[#435648]">
                  the photocrafters
                </span>
              </div>
            )}
          </div>

          <div className="mt-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef2ef] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#3f5246]">
              <Lock className="h-3 w-3" />
              Private Client Gallery
            </span>
            <h1 className="mt-3 font-display text-3xl font-semibold text-[#2c3530]">
              {galleryState.meta.client_name}
            </h1>
            {formattedDate && (
              <p className="mt-1 text-xs font-medium uppercase tracking-[0.16em] text-[#5f7367]">
                {formattedDate}
              </p>
            )}
            <p className="mt-3 text-sm text-[#2c3530]/65">
              Enter your 4-digit access PIN to view and select photos.
            </p>
          </div>

          <form onSubmit={handlePinSubmit} className="mt-6 space-y-4">
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              value={pinInput}
              onChange={(e) =>
                setPinInput(e.target.value.replace(/\D/g, "").slice(0, 4))
              }
              placeholder="• • • •"
              className="w-full rounded-2xl border border-[#3f5246]/25 bg-[#faf8f5] px-4 py-4 text-center font-display text-2xl font-semibold tracking-[0.55em] text-[#2c3530] outline-none transition-colors focus:border-[#3f5246] focus:bg-white"
            />

            {galleryState.invalidPin && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                Incorrect PIN. Please check the 4-digit code shared with you.
              </p>
            )}

            <button
              type="submit"
              disabled={pinLoading || pinInput.length < 4}
              className="w-full cursor-pointer rounded-2xl bg-[#3f5246] px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#3f5246]/15 transition-transform hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pinLoading ? "Unlocking Gallery..." : "Unlock Gallery →"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  /* ---------- Unlocked Client Gallery ---------- */
  const { meta } = galleryState;
  const coverPhoto =
    (meta.cover_photo_id
      ? photos.find((p) => p.id === meta.cover_photo_id)
      : undefined) ?? photos[0];
  const heroSrc = coverPhoto
    ? coverPhoto.lightboxUrl
    : meta.cover_photo_id
      ? `https://lh3.googleusercontent.com/d/${meta.cover_photo_id}=s2400`
      : null;
  const heroFallbackSrc = coverPhoto
    ? coverPhoto.fallbackLightboxUrl
    : meta.cover_photo_id
      ? `https://drive.google.com/thumbnail?id=${meta.cover_photo_id}&sz=w2400`
      : null;
  const formattedEventDate = formatEventDate(meta.event_date);

  return (
    <div
      className={`min-h-screen w-full overflow-x-clip ${
        isCocoon
          ? "bg-[#faf8f5] text-[#2c3530]"
          : "bg-[#f6f7f5] text-[#2c3530]"
      }`}
    >
      {/* Full-Bleed Hero Banner */}
      <section className="relative flex min-h-[72vh] w-full flex-col justify-end overflow-hidden bg-[#2c3530] sm:min-h-[68vh] md:min-h-[74vh]">
        {heroSrc && heroFallbackSrc && (
          <DriveImage
            src={heroSrc}
            fallbackSrc={heroFallbackSrc}
            alt={meta.client_name}
            loading="eager"
            className="absolute inset-0 h-full w-full object-cover object-[50%_20%]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15" />

        {/* Top Brand Header inside Hero */}
        <div className="absolute inset-x-0 top-0 z-10 mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-8 sm:py-5">
          <Link
            to={isCocoon ? "/cocoon" : "/"}
            className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3.5 py-1.5 shadow-sm backdrop-blur-md transition-transform hover:scale-[1.02] sm:gap-2.5 sm:px-4 sm:py-2"
          >
            {isCocoon ? (
              <img
                src={cocoonLogoAsset}
                alt="Cocoon by The Crafters"
                className="h-6 w-auto object-contain sm:h-7"
              />
            ) : (
              <>
                <img
                  src={logoAsset}
                  alt="The Photocrafters"
                  className="h-6 w-6 object-contain sm:h-7 sm:w-7"
                />
                <span className="font-display text-xs font-semibold text-[#435648] sm:text-sm">
                  the photocrafters
                </span>
              </>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1.5 text-[11px] font-semibold text-[#2c3530] shadow-sm backdrop-blur-md transition-transform hover:scale-[1.02] sm:gap-2 sm:px-4 sm:py-2 sm:text-xs"
          >
            <Heart
              className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${
                favoritePhotos.length > 0
                  ? "fill-rose-500 text-rose-500"
                  : "text-[#3f5246]"
              }`}
            />
            <span>Album Selection ({favoritePhotos.length})</span>
          </button>
        </div>

        {/* Hero Typography (pinned cleanly to bottom on mobile so faces stay clear above) */}
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-6 pt-28 text-white md:px-10 md:pb-12">
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/85 sm:gap-2 sm:text-[11px]">
            <span className="rounded-full border border-white/30 bg-white/10 px-2.5 py-0.5 backdrop-blur-sm sm:px-3 sm:py-1">
              {isCocoon ? "Cocoon by The Crafters" : "The Photocrafters"}
            </span>
            {formattedEventDate && (
              <span className="rounded-full border border-white/25 bg-black/25 px-2.5 py-0.5 backdrop-blur-sm sm:px-3 sm:py-1">
                {formattedEventDate}
              </span>
            )}
            <span className="rounded-full border border-white/25 bg-black/25 px-2.5 py-0.5 backdrop-blur-sm sm:px-3 sm:py-1">
              {photos.length} Photos
            </span>
          </div>

          <h1 className="mt-2.5 font-display text-3xl font-semibold tracking-tight sm:mt-3 sm:text-4xl md:text-6xl">
            {meta.client_name}
          </h1>

          <p className="mt-1.5 line-clamp-2 max-w-xl text-xs leading-relaxed text-white/85 sm:mt-2 sm:text-sm md:line-clamp-none">
            Tap the heart icon on your favourite frames to shortlist photos for your album and send them directly to our studio.
          </p>

          <div className="mt-4 flex flex-wrap gap-2.5 sm:mt-5 sm:gap-3">
            <a
              href="#gallery-grid"
              className="rounded-2xl bg-white px-5 py-2.5 text-xs font-semibold text-[#2c3530] shadow-lg transition-transform hover:scale-[1.02] sm:px-6 sm:py-3 sm:text-sm"
            >
              Explore Gallery ↓
            </a>
            {favoritePhotos.length > 0 && (
              <button
                type="button"
                onClick={() => setIsDrawerOpen(true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-white/35 bg-white/15 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/25 sm:px-5 sm:py-3 sm:text-sm"
              >
                <Heart className="h-4 w-4 fill-rose-400 text-rose-400" />
                Review {favoritePhotos.length} Selected
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Sticky Category Tabs + Selection Toolbar */}
      <nav
        aria-label="Gallery event categories"
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          isCocoon
            ? "border-[#3f5246]/10 bg-[#faf8f5]/92"
            : "border-[#435648]/10 bg-[#f6f7f5]/92"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveCategoryId("all")}
              className={`shrink-0 cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
                activeCategoryId === "all"
                  ? "bg-[#3f5246] text-white shadow-sm"
                  : "border border-[#3f5246]/15 bg-white text-[#2c3530]/80 hover:border-[#3f5246]/40"
              }`}
            >
              All Photos ({photos.length})
            </button>

            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategoryId(cat.id)}
                className={`shrink-0 cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
                  activeCategoryId === cat.id
                    ? "bg-[#3f5246] text-white shadow-sm"
                    : "border border-[#3f5246]/15 bg-white text-[#2c3530]/80 hover:border-[#3f5246]/40"
                }`}
              >
                {cat.name} ({cat.count})
              </button>
            ))}

            {favoritePhotos.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveCategoryId("favorites")}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
                  activeCategoryId === "favorites"
                    ? "bg-rose-600 text-white shadow-sm"
                    : "border border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-300"
                }`}
              >
                <Heart className="h-3.5 w-3.5 fill-current" />
                Shortlisted ({favoritePhotos.length})
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className="hidden shrink-0 cursor-pointer items-center gap-2 rounded-full bg-[#3f5246] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-transform hover:scale-[1.02] sm:inline-flex"
          >
            <Heart
              className={`h-3.5 w-3.5 ${
                favoritePhotos.length > 0 ? "fill-rose-400 text-rose-400" : ""
              }`}
            />
            Selection ({favoritePhotos.length})
          </button>
        </div>
      </nav>

      {/* Masonry Photo Grid */}
      <main id="gallery-grid" className="mx-auto max-w-7xl px-3 py-8 sm:px-8 sm:py-12">
        {visiblePhotos.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#3f5246]/25 bg-white px-6 py-20 text-center">
            <ImageIcon className="mx-auto h-10 w-10 text-[#5f7367]/60" />
            <h2 className="mt-4 font-display text-xl font-semibold">
              {activeCategoryId === "favorites"
                ? "No shortlisted photos yet"
                : "No photos found in this folder"}
            </h2>
            <p className="mt-2 text-sm text-[#2c3530]/65">
              {activeCategoryId === "favorites"
                ? "Tap the heart button on any photo to add it to your album selection."
                : "Add image files to your Google Drive folder and refresh this page."}
            </p>
          </div>
        ) : (
          <div className="columns-2 gap-3 space-y-3 sm:columns-3 sm:gap-4 sm:space-y-4 lg:columns-4">
            {visiblePhotos.map((photo, idx) => {
              const isFav = favoriteIds.includes(photo.id);
              const aspectStyle =
                photo.width && photo.height
                  ? { aspectRatio: `${photo.width} / ${photo.height}` }
                  : undefined;

              return (
                <div
                  key={photo.id}
                  className="group relative break-inside-avoid overflow-hidden rounded-2xl bg-[#eef2ef]/70 shadow-xs transition-shadow hover:shadow-md"
                  style={aspectStyle}
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    aria-label={`Open ${photo.name}`}
                    className="block h-full w-full cursor-zoom-in text-left"
                  >
                    <DriveImage
                      src={photo.gridUrl}
                      fallbackSrc={photo.fallbackGridUrl}
                      alt={`${meta.client_name} — ${photo.name}`}
                      className="block h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </button>

                  {/* Top-right Action Buttons */}
                  <div className="pointer-events-none absolute inset-x-2 top-2 flex items-center justify-between gap-2">
                    <span className="hidden truncate rounded-full bg-black/45 px-2.5 py-1 text-[10px] font-medium text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100 sm:inline-block">
                      {photo.category}
                    </span>

                    <div className="pointer-events-auto ml-auto flex items-center gap-1.5">
                      <a
                        href={photo.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Download ${photo.name}`}
                        aria-label={`Download ${photo.name}`}
                        onClick={(e) => e.stopPropagation()}
                        className="grid h-8 w-8 place-items-center rounded-full bg-black/45 text-white opacity-90 backdrop-blur-sm transition-all hover:bg-black/70 sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(photo.id);
                        }}
                        aria-label={
                          isFav
                            ? `Remove ${photo.name} from favorites`
                            : `Favorite ${photo.name}`
                        }
                        className={`grid h-8 w-8 cursor-pointer place-items-center rounded-full backdrop-blur-sm transition-all ${
                          isFav
                            ? "bg-rose-500 text-white shadow-sm"
                            : "bg-black/45 text-white opacity-90 hover:bg-black/70 sm:opacity-0 sm:group-hover:opacity-100"
                        }`}
                      >
                        <Heart
                          className={`h-4 w-4 ${isFav ? "fill-white" : ""}`}
                        />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Studio Footer */}
      <footer
        className={`mt-12 border-t px-6 py-10 text-center text-xs ${
          isCocoon
            ? "border-[#3f5246]/10 bg-[#faf8f5] pb-24 text-[#5f7367] sm:pb-12"
            : "border-[#435648]/10 bg-white pb-24 text-[#2c3530]/60 sm:pb-12"
        }`}
      >
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-3">
          <img
            src={isCocoon ? cocoonLogoAsset : logoAsset}
            alt={isCocoon ? "Cocoon by The Crafters" : "The Photocrafters"}
            className="h-9 w-auto object-contain"
          />
          <p>
            Delivered with care by{" "}
            <Link
              to={isCocoon ? "/cocoon" : "/"}
              className="font-semibold text-[#3f5246] underline underline-offset-4"
            >
              {isCocoon ? "Cocoon by The Crafters" : "The Photocrafters"}
            </Link>
          </p>
        </div>
      </footer>

      {/* Floating Bottom Selection Bar (Mobile & Quick Access) */}
      {favoritePhotos.length > 0 && (
        <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className="inline-flex cursor-pointer items-center gap-3 rounded-full border border-white/20 bg-[#3f5246] px-5 py-3 text-sm font-semibold text-white shadow-2xl shadow-[#3f5246]/35 transition-transform hover:scale-[1.02]"
          >
            <Heart className="h-4 w-4 fill-rose-400 text-rose-400" />
            <span>
              {favoritePhotos.length}{" "}
              {favoritePhotos.length === 1 ? "Photo" : "Photos"} Selected
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs">
              Review &amp; Send →
            </span>
          </button>
        </div>
      )}

      {/* Fullscreen Lightbox (=s2400) */}
      {activeLightboxPhoto && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxPhoto.name}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const diff = endX - touchStartX.current;
            if (diff > 50) goToPrevPhoto();
            if (diff < -50) goToNextPhoto();
            touchStartX.current = null;
          }}
          className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white backdrop-blur-sm"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">
                {activeLightboxPhoto.name}
              </div>
              <div className="text-xs text-white/60">
                {activeLightboxPhoto.category} · {lightboxIndex + 1} /{" "}
                {visiblePhotos.length}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => toggleFavorite(activeLightboxPhoto.id)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                  favoriteIds.includes(activeLightboxPhoto.id)
                    ? "bg-rose-500 text-white"
                    : "border border-white/25 bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${
                    favoriteIds.includes(activeLightboxPhoto.id)
                      ? "fill-white"
                      : ""
                  }`}
                />
                <span className="hidden sm:inline">
                  {favoriteIds.includes(activeLightboxPhoto.id)
                    ? "Selected"
                    : "Select for Album"}
                </span>
              </button>

              <a
                href={activeLightboxPhoto.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
              >
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">Download</span>
              </a>

              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Close lightbox"
                className="grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Image Stage */}
          <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4 pb-6 sm:px-14">
            <button
              type="button"
              onClick={goToPrevPhoto}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 z-10 hidden -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-white/10 p-3 text-white backdrop-blur-md transition-colors hover:bg-white/25 sm:grid"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            <DriveImage
              src={activeLightboxPhoto.lightboxUrl}
              fallbackSrc={activeLightboxPhoto.fallbackLightboxUrl}
              alt={activeLightboxPhoto.name}
              loading="eager"
              className="max-h-[82vh] max-w-full rounded-lg object-contain shadow-2xl"
            />

            <button
              type="button"
              onClick={goToNextPhoto}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 z-10 hidden -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-white/10 p-3 text-white backdrop-blur-md transition-colors hover:bg-white/25 sm:grid"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>
        </div>
      )}

      {/* Heart / Album Selection Drawer */}
      {isDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Album Selection"
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
          onClick={() => setIsDrawerOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col bg-[#faf8f5] text-[#2c3530] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#3f5246]/12 px-6 py-4">
              <div>
                <h2 className="font-display text-lg font-semibold">
                  Album Selection ({favoritePhotos.length})
                </h2>
                <p className="text-xs text-[#5f7367]">
                  {meta.client_name} · Selected filenames for print or editing
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                aria-label="Close selection drawer"
                className="grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-[#3f5246]/15 bg-white text-[#2c3530]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {favoritePhotos.length === 0 ? (
                <div className="mt-12 rounded-3xl border border-dashed border-[#3f5246]/20 bg-white p-8 text-center">
                  <Sparkles className="mx-auto h-8 w-8 text-[#5f7367]" />
                  <p className="mt-3 font-display text-base font-semibold">
                    Start Your Album Shortlist
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#5f7367]">
                    Click the heart icon on any photo in the gallery to add it here, then send your chosen filenames straight to our team on WhatsApp.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {favoritePhotos.map((photo) => (
                    <li
                      key={photo.id}
                      className="flex items-center gap-3 rounded-2xl border border-[#3f5246]/12 bg-white p-2.5"
                    >
                      <DriveImage
                        src={photo.gridUrl}
                        fallbackSrc={photo.fallbackGridUrl}
                        alt={photo.name}
                        className="h-14 w-14 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-[#2c3530]">
                          {photo.name}
                        </div>
                        <div className="text-[11px] text-[#5f7367]">
                          {photo.category}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(photo.id)}
                        aria-label={`Remove ${photo.name}`}
                        className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-[#2c3530]/50 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {favoritePhotos.length > 0 && (
              <div className="space-y-2.5 border-t border-[#3f5246]/12 bg-white px-5 py-4">
                {selectionStatus && (
                  <p
                    className={`rounded-xl px-3 py-2 text-xs font-medium ${
                      selectionStatus.type === "saved"
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border border-amber-200 bg-amber-50 text-amber-800"
                    }`}
                  >
                    {selectionStatus.text}
                  </p>
                )}

                <button
                  type="button"
                  disabled={savingSelection}
                  onClick={handleSendWhatsAppSelection}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#3f5246] px-5 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#3f5246]/20 transition-transform hover:scale-[1.01] disabled:cursor-wait disabled:opacity-70"
                >
                  <MessageCircle className="h-4 w-4" />
                  {savingSelection
                    ? "Saving Selection & Opening WhatsApp..."
                    : "Send Selection to Studio WhatsApp →"}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyFilenames}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#3f5246]/20 bg-[#faf8f5] px-3 py-2 text-xs font-semibold text-[#3f5246]"
                  >
                    {copiedFilenames ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied Names!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Filenames
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateFavorites(() => [])}
                    className="cursor-pointer rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    Clear All
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
