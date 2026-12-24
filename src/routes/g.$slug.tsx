import { createFileRoute, Link, useLoaderData } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpDown,
  CalendarClock,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Heart,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  MessageSquare,
  Pause,
  Play,
  RefreshCw,
  ScanFace,
  Share2,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import logoAsset from "@/assets/logo.png";
import cocoonLogoAsset from "@/assets/cocoon/cocoon-logo.png";
import {
  normalizeSortOrder,
  type DownloadQuality,
  type DriveGalleryPhoto,
  type GallerySortOrder,
  type NormalizedFaceBox,
  type PublicDetectedPerson,
  type PublicGalleryResponse,
} from "@/lib/galleryHelpers";
import {
  getPublicGallery,
  saveGallerySelection,
  searchGuestFaceInGallery,
} from "@/lib/galleryServerFns";
import { extractSelfieEmbedding } from "@/lib/faceAiBrowser";
import { downloadGalleryPhotoWithWatermark } from "@/lib/watermarkDownload";
import {
  CountUpNumber,
  MagneticAnchor,
  MagneticButton,
  SlidingPillTabs,
  type SlidingTabItem,
} from "@/components/MotionPrimitives";

const SORT_LABELS: Record<GallerySortOrder, string> = {
  name_asc: "Name A–Z",
  name_desc: "Name Z–A",
  newest: "Newest First",
  oldest: "Oldest First",
};

const rawStudioWhatsApp = import.meta.env.VITE_STUDIO_WHATSAPP_NUMBER;
const STUDIO_WHATSAPP_NUMBER =
  typeof rawStudioWhatsApp === "string"
    ? rawStudioWhatsApp.replace(/\D/g, "")
    : "";

export function buildClientGalleryHead({
  loaderData,
  params,
  basePath = "g",
}: {
  loaderData: PublicGalleryResponse | undefined;
  params: { slug: string };
  basePath?: "g" | "gallery";
}) {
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
  const pageUrl = `https://www.photocrafters.in/${basePath}/${metaInfo?.slug ?? params.slug}`;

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
}

export const Route = createFileRoute("/g/$slug")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { mode?: string; guest?: string } => ({
    mode: typeof search.mode === "string" ? search.mode : undefined,
    guest: typeof search.guest === "string" ? search.guest : undefined,
  }),
  loaderDeps: ({ search }) => ({
    guest: search.guest,
  }),
  loader: async ({ params, deps }) => {
    return await getPublicGallery({
      data: { slug: params.slug, guestId: deps.guest },
    });
  },
  head: ({ loaderData, params }) =>
    buildClientGalleryHead({ loaderData, params, basePath: "g" }),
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
  style,
  loading = "lazy",
  disableSaveGestures = false,
  fadeOnLoad = false,
}: {
  src: string;
  fallbackSrc: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  loading?: "lazy" | "eager";
  disableSaveGestures?: boolean;
  fadeOnLoad?: boolean;
}) {
  const [currentSrc, setCurrentSrc] = useState(src);
  const [isLoaded, setIsLoaded] = useState(!fadeOnLoad);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setCurrentSrc(src);
    setIsLoaded(!fadeOnLoad);
  }, [src, fadeOnLoad]);

  useEffect(() => {
    if (fadeOnLoad && imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setIsLoaded(true);
    }
  }, [currentSrc, fadeOnLoad]);

  return (
    <img
      ref={imgRef}
      src={currentSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      style={style}
      draggable={!disableSaveGestures}
      onLoad={() => {
        if (fadeOnLoad) setIsLoaded(true);
      }}
      onContextMenu={
        disableSaveGestures ? (e) => e.preventDefault() : undefined
      }
      onDragStart={
        disableSaveGestures ? (e) => e.preventDefault() : undefined
      }
      onError={() => {
        if (currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        }
      }}
      className={`${className ?? ""} ${
        fadeOnLoad
          ? `transition-opacity duration-300 ease-out ${
              isLoaded ? "opacity-100" : "opacity-0"
            }`
          : ""
      } ${
        disableSaveGestures ? "select-none [-webkit-touch-callout:none]" : ""
      }`}
    />
  );
}

function FaceCropAvatar({
  person,
  alt,
}: {
  person: PublicDetectedPerson;
  alt: string;
}) {
  const [src, setSrc] = useState(person.avatarUrl);
  const [cropStyle, setCropStyle] = useState<React.CSSProperties | null>(null);

  useEffect(() => {
    setSrc(person.avatarUrl);
    setCropStyle(null);
  }, [person.avatarUrl]);

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const box: NormalizedFaceBox | null = person.avatarBox;
    if (!box) return;
    const nw = e.currentTarget.naturalWidth;
    const nh = e.currentTarget.naturalHeight;
    if (!nw || !nh) return;

    const minDim = Math.min(nw, nh);
    const faceSide = Math.max(box.width * nw, box.height * nh);
    const cropSidePx = Math.max(
      minDim * 0.16,
      Math.min(minDim, faceSide * 2.1),
    );
    const widthPct = (nw / cropSidePx) * 100;
    const heightPct = (nh / cropSidePx) * 100;
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    const leftPct = Math.max(100 - widthPct, Math.min(0, 50 - cx * widthPct));
    const topPct = Math.max(100 - heightPct, Math.min(0, 50 - cy * heightPct));

    setCropStyle({
      position: "absolute",
      maxWidth: "none",
      width: `${widthPct}%`,
      height: `${heightPct}%`,
      left: `${leftPct}%`,
      top: `${topPct}%`,
    });
  };

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={handleLoad}
      onError={() => {
        if (src !== person.fallbackAvatarUrl) {
          setSrc(person.fallbackAvatarUrl);
        }
      }}
      style={cropStyle ?? undefined}
      className={
        cropStyle ? "pointer-events-none select-none" : "h-full w-full object-cover object-top"
      }
    />
  );
}

function buildWebDownloadUrl(photo: DriveGalleryPhoto): string {
  if (photo.gridUrl.includes("=s")) {
    return photo.gridUrl.replace(/=s\d+.*$/, "=s2048");
  }
  if (photo.gridUrl.includes("sz=w")) {
    return photo.gridUrl.replace(/sz=w\d+/, "sz=w2048");
  }
  return photo.lightboxUrl;
}

function DownloadQualityMenu({
  onSelect,
  className = "",
}: {
  onSelect: (quality: DownloadQuality) => void;
  className?: string;
}) {
  return (
    <div
      role="menu"
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className={`pointer-events-auto absolute z-[9999] rounded-2xl border border-white/15 bg-[#1d2420]/95 p-1.5 text-left text-xs text-white shadow-2xl backdrop-blur-md ${className}`}
    >
      <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/50">
        Download Photo
      </div>
      <button
        type="button"
        role="menuitem"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onSelect("original");
        }}
        className="mt-0.5 flex w-full cursor-pointer flex-col rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/10"
      >
        <span className="font-semibold text-white">Full Quality (Original)</span>
        <span className="text-[11px] text-white/60">
          Untouched full-resolution file
        </span>
      </button>
      <button
        type="button"
        role="menuitem"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onSelect("web");
        }}
        className="flex w-full cursor-pointer flex-col rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/10"
      >
        <span className="font-semibold text-white">Web / Social (Fast)</span>
        <span className="text-[11px] text-white/60">
          Instant save for WhatsApp &amp; IG
        </span>
      </button>
    </div>
  );
}

function sortGalleryPhotos(
  photos: DriveGalleryPhoto[],
  sortOrder: GallerySortOrder,
): DriveGalleryPhoto[] {
  const copy = [...photos];
  switch (sortOrder) {
    case "name_desc":
      return copy.sort((a, b) =>
        b.name.localeCompare(a.name, undefined, {
          numeric: true,
          sensitivity: "base",
        }),
      );
    case "newest":
      return copy.sort((a, b) => {
        const ta = a.createdTime ? Date.parse(a.createdTime) : 0;
        const tb = b.createdTime ? Date.parse(b.createdTime) : 0;
        if (tb !== ta) return tb - ta;
        return a.name.localeCompare(b.name, undefined, {
          numeric: true,
          sensitivity: "base",
        });
      });
    case "oldest":
      return copy.sort((a, b) => {
        const ta = a.createdTime ? Date.parse(a.createdTime) : Number.MAX_SAFE_INTEGER;
        const tb = b.createdTime ? Date.parse(b.createdTime) : Number.MAX_SAFE_INTEGER;
        if (ta !== tb) return ta - tb;
        return a.name.localeCompare(b.name, undefined, {
          numeric: true,
          sensitivity: "base",
        });
      });
    case "name_asc":
    default:
      return copy.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, {
          numeric: true,
          sensitivity: "base",
        }),
      );
  }
}

function ClientGalleryPage() {
  const { slug } = Route.useParams();
  const { mode, guest } = Route.useSearch();
  const initialData = useLoaderData({ from: "/g/$slug" });

  return (
    <ClientGalleryView
      slug={slug}
      mode={mode}
      guestId={guest}
      initialData={initialData}
    />
  );
}

export function ClientGalleryView({
  slug,
  mode,
  guestId,
  initialData,
}: {
  slug: string;
  mode?: string;
  guestId?: string;
  initialData: PublicGalleryResponse;
}) {
  const isGuestView = mode === "view" || Boolean(guestId);

  const [galleryState, setGalleryState] =
    useState<PublicGalleryResponse>(initialData);
  const [refreshingPhotos, setRefreshingPhotos] = useState(false);
  const [showAllOverridingGuest, setShowAllOverridingGuest] = useState(false);

  // Live Selfie Search Modal state (100% browser embedding, never stores selfie)
  const [isSelfieModalOpen, setIsSelfieModalOpen] = useState(false);
  const [selfieSearching, setSelfieSearching] = useState(false);
  const [selfieSearchError, setSelfieSearchError] = useState<string | null>(
    null,
  );
  const [selfieMatchedIds, setSelfieMatchedIds] = useState<string[] | null>(
    null,
  );
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const selfieInputRef = useRef<HTMLInputElement | null>(null);

  const [pinInput, setPinInput] = useState("");
  const [unlockedPin, setUnlockedPin] = useState<string | undefined>(undefined);
  const [pinLoading, setPinLoading] = useState(false);

  const [activeCollection, setActiveCollection] = useState<
    "edited" | "all" | "favorites"
  >(() =>
    initialData.status === "ok" && initialData.meta.has_edited_photos
      ? "edited"
      : "all",
  );
  const [activeCategoryId, setActiveCategoryId] = useState<string>("all");
  const [sortOrder, setSortOrder] = useState<GallerySortOrder>("name_asc");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [isSlideshowPlaying, setIsSlideshowPlaying] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [coverPhotoIds, setCoverPhotoIds] = useState<string[]>([]);
  const [photoNotes, setPhotoNotes] = useState<Record<string, string>>({});
  const [clientNote, setClientNote] = useState("");
  const [lightboxNoteOpen, setLightboxNoteOpen] = useState(false);

  const [downloadingState, setDownloadingState] = useState<{
    photoId: string;
    quality: DownloadQuality;
  } | null>(null);
  const [cardDownloadMenuId, setCardDownloadMenuId] = useState<string | null>(
    null,
  );
  const [lightboxDownloadMenuOpen, setLightboxDownloadMenuOpen] =
    useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [savingSelection, setSavingSelection] = useState(false);
  const [selectionStatus, setSelectionStatus] = useState<{
    type: "saved" | "error";
    text: string;
  } | null>(null);

  const touchStartX = useRef<number | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeDesktopCardMenuRef = useRef<HTMLDivElement | null>(null);
  const activeMobileCardMenuRef = useRef<HTMLDivElement | null>(null);
  const lightboxDownloadMenuRef = useRef<HTMLDivElement | null>(null);
  const lightboxShareMenuRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3200);
  }, []);

  useEffect(() => {
    setGalleryState(initialData);
    setActiveCategoryId("all");
    setLightboxIndex(null);
    setIsSlideshowPlaying(false);
    setShowAllOverridingGuest(false);
    setSelectedPersonId(null);
    if ("meta" in initialData && initialData.meta) {
      setSortOrder(normalizeSortOrder(initialData.meta.sort_order));
    }
  }, [initialData, guestId]);

  // Auto-unlock from sessionStorage if PIN already verified in this browser session
  useEffect(() => {
    if (galleryState.status !== "pin_required") return;
    const savedPin = window.sessionStorage.getItem(`tp_gallery_pin_${slug}`);
    if (!savedPin) return;
    setPinLoading(true);
    getPublicGallery({ data: { slug, pin: savedPin, guestId } })
      .then((res) => {
        if (res.status === "ok") {
          setUnlockedPin(savedPin);
          setSortOrder(normalizeSortOrder(res.meta.sort_order));
          setGalleryState(res);
        } else {
          window.sessionStorage.removeItem(`tp_gallery_pin_${slug}`);
        }
      })
      .finally(() => setPinLoading(false));
  }, [galleryState.status, slug, guestId]);

  // Restore persisted favorites, cover tags, photo notes & client note per slug
  useEffect(() => {
    try {
      const rawFavs = window.localStorage.getItem(`tp_gallery_favs_${slug}`);
      if (rawFavs) {
        const parsed = JSON.parse(rawFavs);
        if (Array.isArray(parsed)) {
          setFavoriteIds(parsed.filter((x): x is string => typeof x === "string"));
        }
      }
      const rawCovers = window.localStorage.getItem(`tp_gallery_covers_${slug}`);
      if (rawCovers) {
        const parsed = JSON.parse(rawCovers);
        if (Array.isArray(parsed)) {
          setCoverPhotoIds(
            parsed.filter((x): x is string => typeof x === "string"),
          );
        }
      }
      const rawNotes = window.localStorage.getItem(`tp_gallery_notes_${slug}`);
      if (rawNotes) {
        const parsed = JSON.parse(rawNotes);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          setPhotoNotes(parsed as Record<string, string>);
        }
      }
      const rawClientNote = window.localStorage.getItem(
        `tp_gallery_client_note_${slug}`,
      );
      if (rawClientNote) setClientNote(rawClientNote);
    } catch {
      // Ignore storage error
    }
  }, [slug]);

  const persistFavorites = useCallback(
    (next: string[]) => {
      try {
        window.localStorage.setItem(
          `tp_gallery_favs_${slug}`,
          JSON.stringify(next),
        );
      } catch {
        // Ignore storage error
      }
    },
    [slug],
  );

  const persistCovers = useCallback(
    (next: string[]) => {
      try {
        window.localStorage.setItem(
          `tp_gallery_covers_${slug}`,
          JSON.stringify(next),
        );
      } catch {
        // Ignore storage error
      }
    },
    [slug],
  );

  const persistPhotoNotes = useCallback(
    (next: Record<string, string>) => {
      try {
        window.localStorage.setItem(
          `tp_gallery_notes_${slug}`,
          JSON.stringify(next),
        );
      } catch {
        // Ignore storage error
      }
    },
    [slug],
  );

  const currentMeta =
    galleryState.status === "ok" ? galleryState.meta : undefined;
  const hasAllPhotos = Boolean(currentMeta?.has_all_photos);
  const hasEditedPhotos = Boolean(currentMeta?.has_edited_photos);
  const isEditedOnlyMode = hasEditedPhotos && !hasAllPhotos;
  const isBothMode = hasEditedPhotos && hasAllPhotos;
  const showSelectionUi = !isGuestView && !isEditedOnlyMode;

  const maxLimit = currentMeta?.max_selection_limit ?? 0;
  const isLocked = Boolean(currentMeta?.selection_locked);
  const canEditSelection = showSelectionUi && !isLocked;
  const isViewingEditedInBothMode = isBothMode && activeCollection === "edited";
  const canEditCardButtons = canEditSelection && !isViewingEditedInBothMode;

  useEffect(() => {
    if (galleryState.status !== "ok") return;
    setActiveCollection(galleryState.meta.has_edited_photos ? "edited" : "all");
    setActiveCategoryId("all");

    const lockedData = galleryState.lockedSelection;
    if (
      galleryState.meta.selection_locked &&
      lockedData &&
      lockedData.selectedIds.length > 0
    ) {
      setFavoriteIds(lockedData.selectedIds);
      setCoverPhotoIds(lockedData.coverPhotoIds);
      setPhotoNotes(lockedData.photoNotes);
      if (lockedData.clientNote) {
        setClientNote(lockedData.clientNote);
      }
    }
  }, [galleryState]);

  const toggleFavorite = useCallback(
    (photoId: string) => {
      if (!canEditSelection) return;
      setFavoriteIds((prev) => {
        if (prev.includes(photoId)) {
          const next = prev.filter((id) => id !== photoId);
          persistFavorites(next);
          setCoverPhotoIds((cPrev) => {
            const cNext = cPrev.filter((id) => id !== photoId);
            persistCovers(cNext);
            return cNext;
          });
          return next;
        }
        if (maxLimit > 0 && prev.length >= maxLimit) {
          showToast(
            `You've reached the maximum limit of ${maxLimit} photos for your selection.`,
          );
          return prev;
        }
        const next = [...prev, photoId];
        persistFavorites(next);
        return next;
      });
    },
    [canEditSelection, maxLimit, persistCovers, persistFavorites, showToast],
  );

  const toggleCoverPhoto = useCallback(
    (photoId: string) => {
      if (!canEditSelection) return;
      const isAlreadyFav = favoriteIds.includes(photoId);
      if (!isAlreadyFav && maxLimit > 0 && favoriteIds.length >= maxLimit) {
        showToast(
          `You've reached the maximum limit of ${maxLimit} photos for your selection.`,
        );
        return;
      }

      if (!isAlreadyFav) {
        setFavoriteIds((prev) => {
          const next = [...prev, photoId];
          persistFavorites(next);
          return next;
        });
      }

      setCoverPhotoIds((prev) => {
        const exists = prev.includes(photoId);
        const next = exists
          ? prev.filter((id) => id !== photoId)
          : [...prev, photoId];
        persistCovers(next);
        showToast(
          exists
            ? "Removed Cover / Frame tag."
            : "Tagged as Cover / Frame choice.",
        );
        return next;
      });
    },
    [
      canEditSelection,
      favoriteIds,
      maxLimit,
      persistCovers,
      persistFavorites,
      showToast,
    ],
  );

  const updatePhotoNote = useCallback(
    (photoId: string, note: string) => {
      if (!canEditSelection) return;
      setPhotoNotes((prev) => {
        const next = { ...prev };
        if (note) {
          next[photoId] = note;
        } else {
          delete next[photoId];
        }
        persistPhotoNotes(next);
        return next;
      });
    },
    [canEditSelection, persistPhotoNotes],
  );

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim()) return;
    setPinLoading(true);
    try {
      const res = await getPublicGallery({
        data: { slug, pin: pinInput, guestId },
      });
      if (res.status === "ok") {
        window.sessionStorage.setItem(
          `tp_gallery_pin_${slug}`,
          pinInput.trim(),
        );
        setUnlockedPin(pinInput.trim());
        setSortOrder(normalizeSortOrder(res.meta.sort_order));
      }
      setGalleryState(res);
    } finally {
      setPinLoading(false);
    }
  };

  const handleCheckNewPhotos = async () => {
    if (refreshingPhotos) return;
    setRefreshingPhotos(true);
    try {
      const res = await getPublicGallery({
        data: { slug, pin: unlockedPin, guestId },
      });
      setGalleryState(res);
      showToast("Gallery refreshed with latest Google Drive photos.");
    } catch {
      showToast("Unable to refresh gallery right now.");
    } finally {
      setRefreshingPhotos(false);
    }
  };

  const handleQuickSelfieSearch = async (file: File | null) => {
    if (!file) return;
    setSelfieSearching(true);
    setSelfieSearchError(null);
    try {
      const embedding = await extractSelfieEmbedding(file);
      const res = await searchGuestFaceInGallery({
        data: { slug, pin: unlockedPin, faceEmbedding: embedding },
      });
      setSelfieMatchedIds(res.photoIds);
      setShowAllOverridingGuest(false);
      setIsSelfieModalOpen(false);
      showToast(
        res.photoIds.length > 0
          ? `Found ${res.photoIds.length} photo${res.photoIds.length === 1 ? "" : "s"} matching your face!`
          : "No matching photos indexed yet—try again later.",
      );
    } catch (err) {
      setSelfieSearchError(
        err instanceof Error
          ? err.message
          : "Could not scan your selfie. Please try another photo.",
      );
    } finally {
      setSelfieSearching(false);
      if (selfieInputRef.current) selfieInputRef.current.value = "";
    }
  };

  const brand =
    "meta" in galleryState && galleryState.meta?.brand === "cocoon"
      ? "cocoon"
      : "weddings";
  const isCocoon = brand === "cocoon";

  const allPhotos = galleryState.status === "ok" ? galleryState.photos : [];
  const categories =
    galleryState.status === "ok" ? galleryState.categories : [];
  const editedPhotos =
    galleryState.status === "ok" ? galleryState.editedPhotos : [];
  const guestMatch =
    galleryState.status === "ok" ? (galleryState.guestMatch ?? null) : null;
  const detectedPeople =
    galleryState.status === "ok" ? (galleryState.detectedPeople ?? []) : [];
  const activePerson =
    detectedPeople.find((p) => p.id === selectedPersonId) ?? null;
  const activeGuestFilterIds: string[] | null =
    guestMatch && !showAllOverridingGuest
      ? guestMatch.matched_photo_ids
      : selfieMatchedIds !== null && !showAllOverridingGuest
        ? selfieMatchedIds
        : null;
  const hasAnyGuestMatchContext = Boolean(
    guestMatch || selfieMatchedIds !== null,
  );
  const totalGalleryPhotoCount = isEditedOnlyMode
    ? editedPhotos.length
    : isBothMode
      ? editedPhotos.length + allPhotos.length
      : allPhotos.length;

  const filteredPhotos = useMemo(() => {
    let base: DriveGalleryPhoto[];
    if (isEditedOnlyMode) {
      base = editedPhotos;
    } else if (isBothMode) {
      if (activeCollection === "edited") {
        base = editedPhotos;
      } else if (activeCollection === "favorites") {
        base = allPhotos.filter((p) => favoriteIds.includes(p.id));
      } else if (activeCategoryId === "all") {
        base = allPhotos;
      } else {
        base = allPhotos.filter((p) => p.categoryId === activeCategoryId);
      }
    } else if (activeCategoryId === "all") {
      base = allPhotos;
    } else if (activeCategoryId === "favorites") {
      base = allPhotos.filter((p) => favoriteIds.includes(p.id));
    } else {
      base = allPhotos.filter((p) => p.categoryId === activeCategoryId);
    }

    if (activeGuestFilterIds !== null) {
      const idSet = new Set(activeGuestFilterIds);
      return base.filter((p) => idSet.has(p.id));
    }
    if (activePerson) {
      const personSet = new Set(activePerson.photoIds);
      return base.filter((p) => personSet.has(p.id));
    }
    return base;
  }, [
    isEditedOnlyMode,
    isBothMode,
    activeCollection,
    activeCategoryId,
    allPhotos,
    editedPhotos,
    favoriteIds,
    activeGuestFilterIds,
    activePerson,
  ]);

  const visiblePhotos = useMemo(
    () => sortGalleryPhotos(filteredPhotos, sortOrder),
    [filteredPhotos, sortOrder],
  );

  const favoritePhotos = useMemo(
    () => allPhotos.filter((p) => favoriteIds.includes(p.id)),
    [allPhotos, favoriteIds],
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

  // Ambient Slideshow auto-advance (snappy interval)
  useEffect(() => {
    if (!isSlideshowPlaying || lightboxIndex === null || visiblePhotos.length <= 1) {
      return;
    }
    const timer = setInterval(() => {
      setLightboxIndex((prev) => {
        if (prev === null || visiblePhotos.length === 0) return null;
        return (prev + 1) % visiblePhotos.length;
      });
    }, 3600);
    return () => clearInterval(timer);
  }, [isSlideshowPlaying, lightboxIndex, visiblePhotos.length]);

  // Background preload next 3 upcoming slideshow/lightbox images (=s1600)
  useEffect(() => {
    if (lightboxIndex === null || visiblePhotos.length <= 1) return;
    const preloaded: HTMLImageElement[] = [];
    for (let offset = 1; offset <= Math.min(3, visiblePhotos.length - 1); offset++) {
      const nextPhoto =
        visiblePhotos[(lightboxIndex + offset) % visiblePhotos.length];
      if (!nextPhoto) continue;
      const img = new Image();
      img.referrerPolicy = "no-referrer";
      img.src = nextPhoto.slideshowUrl;
      preloaded.push(img);
    }
    return () => {
      preloaded.length = 0;
    };
  }, [lightboxIndex, visiblePhotos]);

  useEffect(() => {
    setLightboxDownloadMenuOpen(false);
    setIsShareOpen(false);
  }, [lightboxIndex]);

  useEffect(() => {
    if (lightboxIndex === null) {
      setIsSlideshowPlaying(false);
      setLightboxNoteOpen(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        if (e.key === "Escape") {
          target.blur();
          setLightboxNoteOpen(false);
        }
        return;
      }
      if (e.key === "Escape") {
        if (lightboxDownloadMenuOpen || isShareOpen) {
          setLightboxDownloadMenuOpen(false);
          setIsShareOpen(false);
          return;
        }
        setLightboxIndex(null);
      } else if (e.key === "ArrowRight") {
        setIsSlideshowPlaying(false);
        goToNextPhoto();
      } else if (e.key === "ArrowLeft") {
        setIsSlideshowPlaying(false);
        goToPrevPhoto();
      } else if (e.key === " ") {
        e.preventDefault();
        setIsSlideshowPlaying((p) => !p);
      } else if (
        canEditCardButtons &&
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
    lightboxDownloadMenuOpen,
    isShareOpen,
    canEditCardButtons,
    goToNextPhoto,
    goToPrevPhoto,
    visiblePhotos,
    toggleFavorite,
  ]);

  // Close open download/share menus on outside pointerdown or Escape
  useEffect(() => {
    if (!cardDownloadMenuId && !lightboxDownloadMenuOpen && !isShareOpen) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;

      if (cardDownloadMenuId) {
        const insideDesktopMenu =
          activeDesktopCardMenuRef.current !== null &&
          activeDesktopCardMenuRef.current.contains(target);
        const insideMobileMenu =
          activeMobileCardMenuRef.current !== null &&
          activeMobileCardMenuRef.current.contains(target);
        if (!insideDesktopMenu && !insideMobileMenu) {
          setCardDownloadMenuId(null);
        }
      }

      if (
        lightboxDownloadMenuOpen &&
        lightboxDownloadMenuRef.current &&
        !lightboxDownloadMenuRef.current.contains(target)
      ) {
        setLightboxDownloadMenuOpen(false);
      }

      if (
        isShareOpen &&
        lightboxShareMenuRef.current &&
        !lightboxShareMenuRef.current.contains(target)
      ) {
        setIsShareOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCardDownloadMenuId(null);
        setLightboxDownloadMenuOpen(false);
        setIsShareOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [cardDownloadMenuId, lightboxDownloadMenuOpen, isShareOpen]);

  const handleDownloadPhoto = async (
    photo: DriveGalleryPhoto,
    quality: DownloadQuality,
  ) => {
    if (
      galleryState.status !== "ok" ||
      !galleryState.meta.allow_downloads ||
      downloadingState
    ) {
      return;
    }
    setCardDownloadMenuId(null);
    setLightboxDownloadMenuOpen(false);
    setDownloadingState({ photoId: photo.id, quality });
    showToast(
      quality === "original"
        ? `Downloading Original (${photo.name})...`
        : `Preparing ${photo.name}...`,
    );
    try {
      await downloadGalleryPhotoWithWatermark({
        slug: galleryState.meta.slug,
        pin: unlockedPin,
        fileId: photo.id,
        fileName: photo.name,
        quality,
        fastUrl: quality === "web" ? buildWebDownloadUrl(photo) : undefined,
        brand: galleryState.meta.brand,
        watermarkDownloads: galleryState.meta.watermark_downloads,
      });
      showToast(
        quality === "original"
          ? `Downloaded Full Quality ${photo.name}`
          : `Downloaded Web / Social ${photo.name}`,
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Unable to download this photo right now.",
      );
    } finally {
      setDownloadingState(null);
    }
  };

  const handleCompleteSelection = async () => {
    if (
      favoritePhotos.length === 0 ||
      galleryState.status !== "ok" ||
      savingSelection ||
      galleryState.meta.selection_locked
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
          clientNote: clientNote.trim() || undefined,
          coverPhotoIds,
          photoNotes,
          lockSelection: true,
        },
      });

      setGalleryState((prev) =>
        prev.status === "ok"
          ? {
              ...prev,
              meta: { ...prev.meta, selection_locked: true },
            }
          : prev,
      );
      setSelectionStatus({
        type: "saved",
        text: "Album selection completed & locked.",
      });
    } catch (err) {
      setSelectionStatus({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Could not save selection to studio records.",
      });
      setSavingSelection(false);
      return;
    } finally {
      setSavingSelection(false);
    }

    const formattedDate = formatEventDate(galleryState.meta.event_date);
    const dateSegment = formattedDate ? ` (${formattedDate})` : "";
    const message = `Hi The Photocrafters, our album selection for ${galleryState.meta.client_name}${dateSegment} is completed! Total photos selected: ${favoritePhotos.length}. Please check.`;

    const waBase = STUDIO_WHATSAPP_NUMBER
      ? `https://wa.me/${STUDIO_WHATSAPP_NUMBER}`
      : "https://wa.me/";
    const waUrl = `${waBase}?text=${encodeURIComponent(message)}`;
    const opened = window.open(waUrl, "_blank", "noopener,noreferrer");
    if (!opened) {
      window.location.href = waUrl;
    }
  };

  const handleSharePhoto = async (action: "whatsapp" | "caption" | "native") => {
    if (galleryState.status !== "ok") return;
    const brandLabel = isCocoon
      ? "Cocoon by The Crafters"
      : "The Photocrafters";
    const guestUrl = `https://www.photocrafters.in/g/${galleryState.meta.slug}?mode=view`;
    const caption = `Captured by ${brandLabel} ✨ ${galleryState.meta.client_name} — ${guestUrl}`;

    if (action === "native" && typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `${galleryState.meta.client_name} | ${brandLabel}`,
          text: `Captured by ${brandLabel} ✨`,
          url: guestUrl,
        });
      } catch {
        // User cancelled share
      }
      return;
    }

    if (action === "whatsapp") {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(caption)}`,
        "_blank",
        "noopener,noreferrer",
      );
      return;
    }

    try {
      await navigator.clipboard.writeText(caption);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      window.prompt("Copy share caption:", caption);
    }
  };

  /* ---------- Expired State ---------- */
  if (galleryState.status === "expired") {
    return (
      <div
        className={`flex min-h-screen flex-col items-center justify-center px-6 text-center ${
          isCocoon ? "bg-[#faf8f5] text-[#2c3530]" : "bg-[#f6f7f5] text-[#2c3530]"
        }`}
      >
        <img
          src={isCocoon ? "/cocoon-logo.png" : "/logo.png"}
          alt={isCocoon ? "Cocoon by The Crafters" : "The Photocrafters"}
          className="h-12 w-auto object-contain"
        />
        <span className="mt-6 rounded-full bg-[#eef2ef] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#5f7367]">
          Link Expired
        </span>
        <h1 className="mt-3 font-display text-2xl font-semibold sm:text-3xl">
          {galleryState.meta.client_name}
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-[#2c3530]/75">
          This gallery link has expired. Please contact{" "}
          {isCocoon ? "Cocoon by The Crafters" : "The Photocrafters"} to
          reactivate access.
        </p>
        <Link
          to={isCocoon ? "/cocoon" : "/"}
          className="mt-6 rounded-2xl bg-[#3f5246] px-6 py-3 text-sm font-semibold text-white"
        >
          Visit Our Website →
        </Link>
      </div>
    );
  }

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
          We couldn&apos;t find a client gallery at{" "}
          <code className="font-mono">/g/{slug}</code>. Please check the link
          shared by our studio.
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
              {isGuestView ? "Guest Gallery Access" : "Private Client Gallery"}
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
              Enter your 4-digit access PIN to view this gallery.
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
  const heroCandidatePool = [...editedPhotos, ...allPhotos];
  const coverPhoto =
    (meta.cover_photo_id
      ? heroCandidatePool.find((p) => p.id === meta.cover_photo_id)
      : undefined) ?? heroCandidatePool[0];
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
  const formattedDeadline = formatEventDate(meta.selection_deadline);
  const selectionCounterLabel =
    meta.max_selection_limit > 0
      ? `${favoritePhotos.length} / ${meta.max_selection_limit}`
      : `${favoritePhotos.length}`;
  const overlayLogoSrc = isCocoon ? "/cocoon-logo.png" : "/logo.png";

  return (
    <div
      className={`min-h-screen w-full overflow-x-clip ${
        isCocoon
          ? "bg-[#faf8f5] text-[#2c3530]"
          : "bg-[#f6f7f5] text-[#2c3530]"
      }`}
    >
      {/* Polite Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed left-1/2 top-5 z-[60] -translate-x-1/2 rounded-full bg-[#2c3530] px-5 py-2.5 text-xs font-semibold text-white shadow-xl transition-all"
        >
          {toastMessage}
        </div>
      )}

      {/* Full-Bleed Hero Banner */}
      <section className="relative flex min-h-[72vh] w-full flex-col justify-end overflow-hidden bg-[#2c3530] sm:min-h-[68vh] md:min-h-[74vh]">
        {heroSrc && heroFallbackSrc && (
          <DriveImage
            src={heroSrc}
            fallbackSrc={heroFallbackSrc}
            alt={meta.client_name}
            loading="eager"
            disableSaveGestures={!meta.allow_downloads}
            style={{ objectPosition: meta.cover_focal_point || "50% 50%" }}
            className="absolute inset-0 h-full w-full object-cover"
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

          <div className="flex items-center gap-2">
            {isGuestView ? (
              <span className="rounded-full bg-white/90 px-3.5 py-1.5 text-[11px] font-semibold text-[#3f5246] shadow-sm backdrop-blur-md">
                Guest View
              </span>
            ) : showSelectionUi ? (
              <button
                type="button"
                onClick={() => setIsDrawerOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1.5 text-[11px] font-semibold text-[#2c3530] shadow-sm backdrop-blur-md transition-transform hover:scale-[1.02] sm:gap-2 sm:px-4 sm:py-2 sm:text-xs"
              >
                {meta.selection_locked ? (
                  <>
                    <Lock className="h-3.5 w-3.5 text-amber-700 sm:h-4 sm:w-4" />
                    <span>Selection Locked ({favoritePhotos.length})</span>
                  </>
                ) : (
                  <>
                    <Heart
                      className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${
                        favoritePhotos.length > 0
                          ? "fill-rose-500 text-rose-500"
                          : "text-[#3f5246]"
                      }`}
                    />
                    <span>Selection ({selectionCounterLabel})</span>
                  </>
                )}
              </button>
            ) : null}
          </div>
        </div>

        {/* Hero Typography */}
        <div
          className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-6 pt-28 text-white md:px-10 md:pb-12"
        >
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
              <CountUpNumber end={totalGalleryPhotoCount} /> Photos
            </span>
          </div>

          <h1 className="mt-2.5 font-display text-3xl font-semibold tracking-tight sm:mt-3 sm:text-4xl md:text-6xl">
            {meta.client_name}
          </h1>

          <div className="mt-4 flex flex-wrap gap-2.5 sm:mt-5 sm:gap-3">
            <MagneticAnchor
              href="#gallery-grid"
              className="rounded-2xl bg-white px-5 py-2.5 text-xs font-semibold text-[#2c3530] shadow-lg transition-transform hover:scale-[1.02] sm:px-6 sm:py-3 sm:text-sm"
            >
              Explore Gallery ↓
            </MagneticAnchor>
          </div>
        </div>
      </section>

      {/* Sticky Editorial Toolbar */}
      <nav
        aria-label="Gallery toolbar"
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          isCocoon
            ? "border-[#3f5246]/10 bg-[#faf8f5]/94"
            : "border-[#435648]/10 bg-[#f6f7f5]/94"
        }`}
      >
        <div
          className={`mx-auto flex max-w-7xl px-3 py-2.5 sm:px-8 sm:py-3 ${
            isEditedOnlyMode
              ? "flex-row items-center justify-end gap-2 sm:gap-3"
              : "flex-col gap-2 md:flex-row md:items-center md:justify-between md:gap-3"
          }`}
        >
          {/* Left: Event / Collection Sliding-Pill Tabs (Hidden in Case 1: Edited-Only) */}
          {!isEditedOnlyMode && (
            <SlidingPillTabs
              tabs={
                isBothMode
                  ? [
                      {
                        id: "edited",
                        label: `Edited Photos (${editedPhotos.length})`,
                      },
                      {
                        id: "all",
                        label: `All Photos (${allPhotos.length})`,
                      },
                      ...(showSelectionUi && favoritePhotos.length > 0
                        ? [
                            {
                              id: "favorites",
                              label: `${
                                meta.selection_locked ? "🔒" : "♥"
                              } Selected Photos (${favoritePhotos.length})`,
                              accent: "rose" as const,
                            } satisfies SlidingTabItem,
                          ]
                        : []),
                    ]
                  : [
                      { id: "all", label: `All Photos (${allPhotos.length})` },
                      ...categories.map((cat) => ({
                        id: cat.id,
                        label: `${cat.name} (${cat.count})`,
                      })),
                      ...(showSelectionUi && favoritePhotos.length > 0
                        ? [
                            {
                              id: "favorites",
                              label: `${
                                meta.selection_locked ? "🔒" : "♥"
                              } Selected Only (${favoritePhotos.length})`,
                              accent: "rose" as const,
                            } satisfies SlidingTabItem,
                          ]
                        : []),
                    ]
              }
              activeId={isBothMode ? activeCollection : activeCategoryId}
              onChange={(id) => {
                if (isBothMode) {
                  setActiveCollection(id as "edited" | "all" | "favorites");
                  if (id === "all") setActiveCategoryId("all");
                } else {
                  setActiveCategoryId(id);
                }
              }}
              className="no-scrollbar flex w-full min-w-0 items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-1 md:flex-1 md:pb-0 sm:gap-2"
            />
          )}

          {/* Right: Locked Badge, Sort, Alerts, Refresh, Slideshow & Selection Trigger */}
          <div
            className={`flex w-full flex-wrap items-center justify-between gap-2 md:w-auto md:shrink-0 md:justify-end ${
              isEditedOnlyMode
                ? "w-auto justify-end"
                : "border-t border-[#3f5246]/8 pt-2 md:border-t-0 md:pt-0"
            }`}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
              {showSelectionUi && meta.selection_locked && (
                <span className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 sm:px-3">
                  <Lock className="h-3 w-3 shrink-0" />
                  <span>Selection Locked</span>
                </span>
              )}

              {showSelectionUi && !meta.selection_locked && formattedDeadline && (
                <span className="hidden items-center gap-1.5 rounded-full border border-[#c5b49b]/60 bg-white px-3 py-1.5 text-[11px] font-medium text-[#5f7367] lg:inline-flex">
                  <CalendarClock className="h-3.5 w-3.5 text-[#3f5246]" />
                  Selection Due: {formattedDeadline}
                </span>
              )}

              <div className="relative inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#3f5246]/18 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#2c3530] sm:gap-1.5 sm:px-3">
                <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-[#5f7367]" />
                <span className="hidden sm:inline">
                  {SORT_LABELS[sortOrder]}
                </span>
                <ChevronDown className="h-3 w-3 shrink-0 text-[#5f7367]" />
                <select
                  aria-label="Sort photos"
                  value={sortOrder}
                  onChange={(e) =>
                    setSortOrder(normalizeSortOrder(e.target.value))
                  }
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                >
                  <option value="name_asc">Name A–Z</option>
                  <option value="name_desc">Name Z–A</option>
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                </select>
              </div>

              {meta.ai_engine !== "off" && !guestMatch && (
                <Link
                  to="/gallery/$slug/register"
                  params={{ slug }}
                  title="Get Photo Alerts"
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#3f5246]/18 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#3f5246] transition-colors hover:bg-[#eef2ef] sm:px-3"
                >
                  <Camera className="h-3.5 w-3.5 shrink-0" />
                  <span>Alerts</span>
                </Link>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                disabled={refreshingPhotos}
                onClick={handleCheckNewPhotos}
                title="Check Google Drive for newly uploaded photos"
                className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#3f5246]/18 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#3f5246] transition-colors hover:bg-[#eef2ef] disabled:opacity-60 sm:px-3"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 shrink-0 ${
                    refreshingPhotos ? "animate-spin" : ""
                  }`}
                />
                <span className="hidden lg:inline">
                  {refreshingPhotos ? "Checking..." : "Check New Photos"}
                </span>
                <span className="lg:hidden">
                  {refreshingPhotos ? "Checking" : "Refresh"}
                </span>
              </button>

              {visiblePhotos.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setLightboxIndex(0);
                    setIsSlideshowPlaying(true);
                  }}
                  className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-[#3f5246]/18 bg-white px-3 py-1.5 text-xs font-semibold text-[#3f5246] transition-colors hover:bg-[#eef2ef] sm:px-3.5"
                >
                  <Play className="h-3 w-3 shrink-0 fill-current" />
                  <span className="md:hidden">Slideshow</span>
                  <span className="hidden md:inline">Play Slideshow</span>
                </button>
              )}

              {showSelectionUi && (
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(true)}
                  className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-[#3f5246] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-transform hover:scale-[1.02] sm:px-4"
                >
                  {meta.selection_locked ? (
                    <>
                      <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <span>Selected ({favoritePhotos.length})</span>
                    </>
                  ) : (
                    <>
                      <Heart
                        className={`h-3.5 w-3.5 shrink-0 ${
                          favoritePhotos.length > 0
                            ? "fill-rose-400 text-rose-400"
                            : ""
                        }`}
                      />
                      <span>Selected ({selectionCounterLabel})</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Sub-folder Ceremony Pills in Case 3 when viewing All Photos */}
        {isBothMode &&
          activeCollection === "all" &&
          categories.length > 0 && (
            <div className="border-t border-[#3f5246]/8 bg-white/50">
              <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-3 py-2 sm:px-8">
                <button
                  type="button"
                  onClick={() => setActiveCategoryId("all")}
                  className={`shrink-0 cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                    activeCategoryId === "all"
                      ? "bg-[#3f5246] text-white"
                      : "bg-[#eef2ef] text-[#5f7367] hover:text-[#2c3530]"
                  }`}
                >
                  All Ceremonies ({allPhotos.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategoryId(cat.id)}
                    className={`shrink-0 cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                      activeCategoryId === cat.id
                        ? "bg-[#3f5246] text-white"
                        : "bg-[#eef2ef] text-[#5f7367] hover:text-[#2c3530]"
                    }`}
                  >
                    {cat.name} ({cat.count})
                  </button>
                ))}
              </div>
            </div>
          )}
      </nav>

      {/* Masonry Photo Grid */}
      <main
        id="gallery-grid"
        className="mx-auto max-w-7xl px-3 py-8 sm:px-8 sm:py-12"
      >
        {/* People / Detected Faces Horizontal Strip */}
        {detectedPeople.length > 0 && !hasAnyGuestMatchContext && (
          <div className="mb-6 rounded-2xl border border-[#3f5246]/12 bg-white px-4 py-3.5 shadow-xs sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#506459]">
                  People in this Gallery
                </span>
                <span className="rounded-full bg-[#eef2ef] px-2 py-0.5 text-[10px] font-semibold text-[#3f5246]">
                  {detectedPeople.length}
                </span>
              </div>
              {activePerson && (
                <button
                  type="button"
                  onClick={() => setSelectedPersonId(null)}
                  className="cursor-pointer rounded-full bg-[#3f5246] px-3 py-1 text-[11px] font-semibold text-white transition-opacity hover:opacity-90"
                >
                  Clear Filter · All Photos
                </button>
              )}
            </div>

            <div className="no-scrollbar mt-3 flex items-center gap-3 overflow-x-auto pb-1">
              {detectedPeople.map((person, index) => {
                const isSelected = selectedPersonId === person.id;
                return (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() =>
                      setSelectedPersonId((curr) =>
                        curr === person.id ? null : person.id,
                      )
                    }
                    title={`Filter photos with Person ${index + 1} (${person.photoIds.length} photos)`}
                    className="group flex shrink-0 cursor-pointer flex-col items-center gap-1.5"
                  >
                    <div
                      className={`relative h-14 w-14 overflow-hidden rounded-full bg-[#eef2ef] transition-all sm:h-16 sm:w-16 ${
                        isSelected
                          ? "ring-2 ring-[#3f5246] ring-offset-2"
                          : "border border-[#3f5246]/20 group-hover:border-[#3f5246]"
                      }`}
                    >
                      <FaceCropAvatar
                        person={person}
                        alt={`Person ${index + 1}`}
                      />
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                        isSelected
                          ? "bg-[#3f5246] text-white"
                          : "bg-[#eef2ef] text-[#506459] group-hover:text-[#2c3530]"
                      }`}
                    >
                      {person.photoIds.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {hasAnyGuestMatchContext && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#3f5246]/20 bg-[#eef2ef] px-4 py-3 text-xs text-[#2c3530] sm:px-5">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#3f5246] text-white">
                <UserCheck className="h-4 w-4" />
              </span>
              <div>
                <div className="font-display text-sm font-semibold text-[#2c3530]">
                  {guestMatch
                    ? `Welcome, ${guestMatch.full_name}`
                    : "Your Personal Face Match"}
                </div>
                <p className="text-[11px] text-[#506459]">
                  {activeGuestFilterIds !== null
                    ? `Showing ${visiblePhotos.length} matched photo${visiblePhotos.length === 1 ? "" : "s"} featuring you.`
                    : `Viewing all gallery photos (${guestMatch?.matched_photo_ids.length ?? selfieMatchedIds?.length ?? 0} matched with you).`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={refreshingPhotos}
                onClick={handleCheckNewPhotos}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#3f5246]/25 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#3f5246] transition-colors hover:bg-[#faf8f5] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3 w-3 ${refreshingPhotos ? "animate-spin" : ""}`}
                />
                {refreshingPhotos ? "Checking..." : "Check New Photos"}
              </button>

              {activeGuestFilterIds !== null ? (
                <button
                  type="button"
                  onClick={() => setShowAllOverridingGuest(true)}
                  className="cursor-pointer rounded-full bg-[#3f5246] px-3.5 py-1.5 text-[11px] font-semibold text-white transition-opacity hover:opacity-90"
                >
                  View All Photos
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowAllOverridingGuest(false)}
                  className="cursor-pointer rounded-full bg-[#3f5246] px-3.5 py-1.5 text-[11px] font-semibold text-white transition-opacity hover:opacity-90"
                >
                  Show Only My Photos
                </button>
              )}
            </div>
          </div>
        )}

        {visiblePhotos.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#3f5246]/25 bg-white px-6 py-20 text-center">
            <ImageIcon className="mx-auto h-10 w-10 text-[#5f7367]/60" />
            <h2 className="mt-4 font-display text-xl font-semibold">
              {(isBothMode
                ? activeCollection === "favorites"
                : activeCategoryId === "favorites")
                ? "No shortlisted photos yet"
                : "No photos found in this folder"}
            </h2>
            <p className="mt-2 text-sm text-[#2c3530]/65">
              {(isBothMode
                ? activeCollection === "favorites"
                : activeCategoryId === "favorites")
                ? meta.selection_locked
                  ? "This selection has been locked by the studio."
                  : "Tap the heart button on any photo to add it to your album selection."
                : "Add image files to your Google Drive folder and refresh this page."}
            </p>
          </div>
        ) : (
          <div className="columns-2 gap-3 space-y-3 sm:columns-3 sm:gap-4 sm:space-y-4 lg:columns-4">
            {visiblePhotos.map((photo, idx) => {
              const isFav = favoriteIds.includes(photo.id);
              const isCover = coverPhotoIds.includes(photo.id);
              const hasNote = Boolean(photoNotes[photo.id]?.trim());
              const isDownloading = downloadingState?.photoId === photo.id;
              const isMenuOpen = cardDownloadMenuId === photo.id;
              const aspectStyle =
                photo.width && photo.height
                  ? { aspectRatio: `${photo.width} / ${photo.height}` }
                  : undefined;

              return (
                <div
                  key={photo.id}
                  className={`group relative break-inside-avoid rounded-2xl bg-[#eef2ef]/70 shadow-xs transition-shadow duration-300 hover:shadow-lg ${
                    isMenuOpen ? "z-30" : ""
                  }`}
                  style={aspectStyle}
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    aria-label={`Open ${photo.name}`}
                    className="relative block h-full w-full cursor-zoom-in overflow-hidden rounded-2xl text-left"
                  >
                    <DriveImage
                      src={photo.gridUrl}
                      fallbackSrc={photo.fallbackGridUrl}
                      alt={`${meta.client_name} — ${photo.name}`}
                      disableSaveGestures={!meta.allow_downloads}
                      fadeOnLoad
                      className="block h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                  </button>

                  {/* Optional Subtle CSS Logo Watermark Overlay */}
                  {meta.watermark_overlay && (
                    <img
                      src={overlayLogoSrc}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-2 left-2 z-10 w-[16%] max-w-[78px] brightness-0 invert opacity-75 drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]"
                    />
                  )}

                  {/* Top-left Status Pills (always subtly shown if tagged) */}
                  {showSelectionUi && !isViewingEditedInBothMode && (isCover || hasNote) && (
                    <div className="pointer-events-none absolute left-2 top-2 z-10 flex items-center gap-1">
                      {isCover && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/95 px-2 py-0.5 text-[10px] font-semibold text-[#2c3530] shadow-xs">
                          <Star className="h-2.5 w-2.5 fill-current" />
                          Cover
                        </span>
                      )}
                      {hasNote && (
                        <span className="grid h-5 w-5 place-items-center rounded-full bg-[#3f5246]/90 text-white shadow-xs">
                          <MessageSquare className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>
                  )}

                  {/* Desktop Floating Glassmorphic Action Bar */}
                  {(canEditCardButtons || meta.allow_downloads) && (
                  <div
                    className={`pointer-events-none absolute right-2 top-2 hidden items-center gap-1 rounded-full bg-black/50 p-1 backdrop-blur-md transition-all duration-200 sm:flex ${
                      isMenuOpen ? "z-40" : "z-10"
                    } ${
                      (showSelectionUi &&
                        !isViewingEditedInBothMode &&
                        (isFav || isCover || hasNote)) ||
                      isMenuOpen ||
                      isDownloading
                        ? "opacity-100"
                        : "opacity-0 group-hover:opacity-100"
                    }`}
                  >
                    {canEditCardButtons && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(photo.id);
                          }}
                          title={isFav ? "Remove from selection" : "Select photo"}
                          aria-label={isFav ? "Remove from selection" : "Select photo"}
                          className={`pointer-events-auto grid h-7 w-7 cursor-pointer place-items-center rounded-full transition-colors ${
                            isFav
                              ? "bg-rose-500 text-white"
                              : "text-white hover:bg-white/20"
                          }`}
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${isFav ? "fill-white" : ""}`}
                          />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleCoverPhoto(photo.id);
                          }}
                          title={isCover ? "Unmark Cover/Frame" : "Mark as Cover/Frame"}
                          aria-label="Mark as Cover or Frame"
                          className={`pointer-events-auto grid h-7 w-7 cursor-pointer place-items-center rounded-full transition-colors ${
                            isCover
                              ? "bg-amber-400 text-[#2c3530]"
                              : "text-white hover:bg-white/20"
                          }`}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${isCover ? "fill-current" : ""}`}
                          />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLightboxIndex(idx);
                            setLightboxNoteOpen(true);
                          }}
                          title="Add photo note"
                          aria-label="Add photo note"
                          className={`pointer-events-auto grid h-7 w-7 cursor-pointer place-items-center rounded-full transition-colors ${
                            hasNote
                              ? "bg-[#3f5246] text-white"
                              : "text-white hover:bg-white/20"
                          }`}
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}

                    {meta.allow_downloads && (
                      <div
                        ref={isMenuOpen ? activeDesktopCardMenuRef : undefined}
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => e.stopPropagation()}
                        className="pointer-events-auto relative"
                      >
                        <button
                          type="button"
                          disabled={downloadingState !== null}
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            setCardDownloadMenuId((curr) =>
                              curr === photo.id ? null : photo.id,
                            );
                          }}
                          aria-expanded={isMenuOpen}
                          aria-haspopup="menu"
                          title={`Download ${photo.name}`}
                          aria-label={`Download ${photo.name}`}
                          className={`grid h-7 w-7 cursor-pointer place-items-center rounded-full transition-colors disabled:opacity-50 ${
                            isMenuOpen
                              ? "bg-white text-[#2c3530]"
                              : "text-white hover:bg-white/20"
                          }`}
                        >
                          <Download
                            className={`h-3.5 w-3.5 ${isDownloading ? "animate-pulse" : ""}`}
                          />
                        </button>

                        {isMenuOpen && (
                          <DownloadQualityMenu
                            className="right-0 top-9 w-56"
                            onSelect={(quality) =>
                              handleDownloadPhoto(photo, quality)
                            }
                          />
                        )}
                      </div>
                    )}
                  </div>
                  )}

                  {/* Mobile Compact Bottom-Right Pill Strip (does not cover faces) */}
                  {(canEditCardButtons || meta.allow_downloads) && (
                    <div
                      className={`pointer-events-auto absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-black/55 p-1 backdrop-blur-md sm:hidden ${
                        isMenuOpen ? "z-40" : "z-10"
                      }`}
                    >
                      {canEditCardButtons && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(photo.id);
                            }}
                            aria-label={isFav ? "Unselect photo" : "Select photo"}
                            className={`grid h-7 w-7 cursor-pointer place-items-center rounded-full ${
                              isFav ? "bg-rose-500 text-white" : "text-white"
                            }`}
                          >
                            <Heart
                              className={`h-3.5 w-3.5 ${isFav ? "fill-white" : ""}`}
                            />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleCoverPhoto(photo.id);
                            }}
                            aria-label="Mark cover"
                            className={`grid h-7 w-7 cursor-pointer place-items-center rounded-full ${
                              isCover
                                ? "bg-amber-400 text-[#2c3530]"
                                : "text-white"
                            }`}
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${isCover ? "fill-current" : ""}`}
                            />
                          </button>
                        </>
                      )}

                      {meta.allow_downloads && (
                        <div
                          ref={isMenuOpen ? activeMobileCardMenuRef : undefined}
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                          className="pointer-events-auto relative"
                        >
                          <button
                            type="button"
                            disabled={downloadingState !== null}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              setCardDownloadMenuId((curr) =>
                                curr === photo.id ? null : photo.id,
                              );
                            }}
                            aria-expanded={isMenuOpen}
                            aria-haspopup="menu"
                            aria-label={`Download ${photo.name}`}
                            className={`grid h-7 w-7 cursor-pointer place-items-center rounded-full disabled:opacity-50 ${
                              isMenuOpen
                                ? "bg-white text-[#2c3530]"
                                : "text-white"
                            }`}
                          >
                            <Download
                              className={`h-3.5 w-3.5 ${isDownloading ? "animate-pulse" : ""}`}
                            />
                          </button>

                          {isMenuOpen && (
                            <DownloadQualityMenu
                              className="bottom-9 right-0 w-[min(210px,calc(100vw-2rem))]"
                              onSelect={(quality) =>
                                handleDownloadPhoto(photo, quality)
                              }
                            />
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {isDownloading && downloadingState && (
                    <div className="pointer-events-none absolute inset-x-2 bottom-11 z-20 flex justify-center sm:bottom-3">
                      <span className="rounded-full border border-white/15 bg-black/75 px-3 py-1 text-[11px] font-medium text-white shadow-md backdrop-blur-md">
                        {downloadingState.quality === "original"
                          ? "Downloading Original..."
                          : "Preparing..."}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Subtle Bottom Instructions & Selection Status Above Footer */}
      <div className="mx-auto max-w-2xl px-6 pb-8 text-center">
        <p className="text-xs leading-relaxed text-[#5f7367] sm:text-sm">
          {isGuestView || isEditedOnlyMode
            ? "Browse the gallery, switch sort order, download your favourite frames, or launch the full-screen slideshow to relive the celebration."
            : meta.selection_locked
              ? "Your selection is locked in read-only mode. Contact our studio if you wish to unlock or add additional frames to your album selection."
              : "Tap the heart icon on your favourite frames to shortlist photos, mark album covers with a star, and submit your completed selection from the Selection drawer."}
        </p>
        {showSelectionUi && meta.selection_locked && (
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#c5b49b]/60 bg-[#eef2ef] px-3.5 py-1 text-[11px] font-semibold text-[#3f5246]">
            <Lock className="h-3 w-3" />
            Selection Locked (Read-Only)
          </div>
        )}
      </div>

      {/* Studio Footer */}
      <footer
        className={`border-t px-6 pt-10 text-center text-xs ${
          showSelectionUi && favoritePhotos.length > 0
            ? "pb-32"
            : meta.ai_engine !== "off" && meta.face_index_path && !guestMatch
              ? "pb-24"
              : "pb-14"
        } ${
          isCocoon
            ? "border-[#3f5246]/10 bg-[#faf8f5] text-[#5f7367]"
            : "border-[#435648]/10 bg-white text-[#2c3530]/60"
        }`}
      >
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-3">
          <img
            src={isCocoon ? cocoonLogoAsset : logoAsset}
            alt={isCocoon ? "Cocoon by The Crafters" : "The Photocrafters"}
            className="h-9 w-auto object-contain"
          />
          <p>
            Crafted from{" "}
            <Link
              to={isCocoon ? "/cocoon" : "/"}
              className="font-semibold text-[#3f5246] underline underline-offset-4"
            >
              {isCocoon ? "Cocoon by The Crafters" : "The Photocrafters"}
            </Link>
          </p>
        </div>
      </footer>

      {/* Floating Find My Face Pill (Bottom-Right Corner) */}
      {meta.ai_engine !== "off" && meta.face_index_path && !guestMatch && (
        <div
          className={`fixed right-4 z-30 transition-all ${
            showSelectionUi && favoritePhotos.length > 0
              ? "bottom-20 sm:bottom-4"
              : "bottom-4"
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setSelfieSearchError(null);
              setIsSelfieModalOpen(true);
            }}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/25 bg-[#3f5246] px-4 py-3 text-xs font-semibold text-white shadow-2xl shadow-[#3f5246]/35 transition-transform hover:scale-[1.03]"
          >
            <ScanFace className="h-4 w-4 shrink-0" />
            <span>Find My Face</span>
          </button>
        </div>
      )}

      {/* Floating Bottom Selection Bar */}
      {showSelectionUi && favoritePhotos.length > 0 && (
        <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className="inline-flex cursor-pointer items-center gap-3 rounded-full border border-white/20 bg-[#3f5246] px-5 py-3 text-sm font-semibold text-white shadow-2xl shadow-[#3f5246]/35 transition-transform hover:scale-[1.02]"
          >
            {meta.selection_locked ? (
              <Lock className="h-4 w-4 text-amber-300" />
            ) : (
              <Heart className="h-4 w-4 fill-rose-400 text-rose-400" />
            )}
            <span>Selected ({selectionCounterLabel})</span>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs">
              {meta.selection_locked ? "View Shortlist →" : "Review & Complete →"}
            </span>
          </button>
        </div>
      )}

      {/* Fullscreen Lightbox (=s2400 + Slideshow + Cover + Note + Share + Auto-Contrast Watermark Download) */}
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
            if (diff > 50) {
              setIsSlideshowPlaying(false);
              goToPrevPhoto();
            }
            if (diff < -50) {
              setIsSlideshowPlaying(false);
              goToNextPhoto();
            }
            touchStartX.current = null;
          }}
          className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white backdrop-blur-sm"
        >
          {/* Top Bar */}
          <div className="relative z-50 flex flex-wrap items-center justify-between gap-2 overflow-visible px-4 py-3.5 sm:px-6">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">
                {activeLightboxPhoto.name}
              </div>
              <div className="text-xs text-white/60">
                {activeLightboxPhoto.category} · {lightboxIndex + 1} /{" "}
                {visiblePhotos.length}
              </div>
            </div>

            <div className="relative z-50 flex flex-wrap items-center gap-1.5 overflow-visible sm:gap-2">
              {canEditCardButtons && (
                <>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(activeLightboxPhoto.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-colors ${
                      favoriteIds.includes(activeLightboxPhoto.id)
                        ? "bg-rose-500 text-white"
                        : "border border-white/25 bg-white/10 text-white hover:bg-white/20"
                    }`}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        favoriteIds.includes(activeLightboxPhoto.id)
                          ? "fill-white"
                          : ""
                      }`}
                    />
                    <span className="hidden md:inline">
                      {favoriteIds.includes(activeLightboxPhoto.id)
                        ? "Selected"
                        : "Select"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleCoverPhoto(activeLightboxPhoto.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-colors ${
                      coverPhotoIds.includes(activeLightboxPhoto.id)
                        ? "bg-amber-400 text-[#2c3530]"
                        : "border border-white/25 bg-white/10 text-white hover:bg-white/20"
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        coverPhotoIds.includes(activeLightboxPhoto.id)
                          ? "fill-current"
                          : ""
                      }`}
                    />
                    <span className="hidden lg:inline">Cover / Frame</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLightboxNoteOpen((v) => !v)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-colors ${
                      photoNotes[activeLightboxPhoto.id] || lightboxNoteOpen
                        ? "bg-[#3f5246] text-white"
                        : "border border-white/25 bg-white/10 text-white hover:bg-white/20"
                    }`}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span className="hidden lg:inline">Note</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setIsSlideshowPlaying((p) => !p)}
                title={isSlideshowPlaying ? "Pause Slideshow" : "Play Slideshow"}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-colors ${
                  isSlideshowPlaying
                    ? "bg-white text-[#2c3530]"
                    : "border border-white/25 bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                {isSlideshowPlaying ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current" />
                )}
                <span className="hidden md:inline">
                  {isSlideshowPlaying ? "Pause" : "Slideshow"}
                </span>
              </button>

              <div
                ref={lightboxShareMenuRef}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                className="relative"
              >
                <button
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxDownloadMenuOpen(false);
                    setIsShareOpen((v) => !v);
                  }}
                  aria-label="Share photo"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20"
                >
                  <Share2 className="h-3.5 w-3.5" />
                </button>

                {isShareOpen && (
                  <div
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    className="pointer-events-auto absolute right-0 top-full z-[9999] mt-2 w-60 rounded-2xl border border-white/15 bg-[#1d2420] p-2.5 text-xs shadow-2xl"
                  >
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/50">
                      Share &amp; Promote
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSharePhoto("whatsapp")}
                      className="mt-1 flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-white hover:bg-white/10"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                      Share on WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSharePhoto("caption")}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-white hover:bg-white/10"
                    >
                      {shareCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          Copied Caption!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-white/80" />
                          Copy Instagram Caption
                        </>
                      )}
                    </button>
                    {typeof navigator !== "undefined" &&
                      typeof navigator.share === "function" && (
                        <button
                          type="button"
                          onClick={() => handleSharePhoto("native")}
                          className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left text-white hover:bg-white/10"
                        >
                          <Share2 className="h-3.5 w-3.5 text-white/80" />
                          More Share Options...
                        </button>
                      )}
                  </div>
                )}
              </div>

              {meta.allow_downloads && (
                <div
                  ref={lightboxDownloadMenuRef}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  className="relative overflow-visible"
                >
                  <MagneticButton
                    type="button"
                    disabled={downloadingState !== null}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsShareOpen(false);
                      setLightboxDownloadMenuOpen((v) => !v);
                    }}
                    aria-expanded={lightboxDownloadMenuOpen}
                    aria-haspopup="menu"
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
                      lightboxDownloadMenuOpen
                        ? "border-white bg-white text-[#2c3530]"
                        : "border-white/25 bg-white/10 text-white hover:bg-white/20"
                    }`}
                  >
                    <Download
                      className={`h-3.5 w-3.5 ${
                        downloadingState?.photoId === activeLightboxPhoto.id
                          ? "animate-pulse"
                          : ""
                      }`}
                    />
                    <span
                      className={
                        downloadingState?.photoId === activeLightboxPhoto.id
                          ? "inline"
                          : "hidden md:inline"
                      }
                    >
                      {downloadingState?.photoId === activeLightboxPhoto.id
                        ? downloadingState.quality === "original"
                          ? "Downloading Original..."
                          : "Preparing..."
                        : "Download"}
                    </span>
                    <ChevronDown className="hidden h-3 w-3 opacity-80 md:inline" />
                  </MagneticButton>

                  {lightboxDownloadMenuOpen && (
                    <DownloadQualityMenu
                      className="right-0 top-full mt-2 w-60"
                      onSelect={(quality) =>
                        handleDownloadPhoto(activeLightboxPhoto, quality)
                      }
                    />
                  )}
                </div>
              )}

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
          <div className="relative z-10 flex flex-1 items-center justify-center overflow-hidden px-4 pb-4 sm:px-14">
            <button
              type="button"
              onClick={() => {
                setIsSlideshowPlaying(false);
                goToPrevPhoto();
              }}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 z-10 hidden -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-white/10 p-3 text-white backdrop-blur-md transition-colors hover:bg-white/25 sm:grid"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>

            <div
              key={activeLightboxPhoto.id}
              className="relative flex max-h-[80vh] max-w-full items-center justify-center animate-in fade-in duration-300"
            >
              <DriveImage
                src={activeLightboxPhoto.slideshowUrl}
                fallbackSrc={activeLightboxPhoto.fallbackSlideshowUrl}
                alt={activeLightboxPhoto.name}
                loading="eager"
                disableSaveGestures={!meta.allow_downloads}
                className="max-h-[78vh] max-w-full rounded-lg object-contain shadow-2xl"
              />
              {meta.watermark_overlay && (
                <img
                  src={overlayLogoSrc}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-3 left-3 w-[15%] max-w-[130px] brightness-0 invert opacity-80 drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)]"
                />
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setIsSlideshowPlaying(false);
                goToNextPhoto();
              }}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 z-10 hidden -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-white/10 p-3 text-white backdrop-blur-md transition-colors hover:bg-white/25 sm:grid"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>

          {/* Inline Per-Photo Note Bar */}
          {canEditCardButtons &&
            (lightboxNoteOpen || Boolean(photoNotes[activeLightboxPhoto.id])) && (
              <div className="mx-auto mb-4 w-full max-w-xl px-4">
                <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2 backdrop-blur-md">
                  <MessageSquare className="h-4 w-4 shrink-0 text-[#c5b49b]" />
                  <input
                    type="text"
                    value={photoNotes[activeLightboxPhoto.id] ?? ""}
                    onChange={(e) =>
                      updatePhotoNote(activeLightboxPhoto.id, e.target.value)
                    }
                    placeholder="Add editing or album layout note for this photo..."
                    className="w-full bg-transparent text-xs text-white placeholder-white/50 outline-none"
                  />
                  {photoNotes[activeLightboxPhoto.id] && (
                    <button
                      type="button"
                      onClick={() =>
                        updatePhotoNote(activeLightboxPhoto.id, "")
                      }
                      className="cursor-pointer text-[11px] text-white/60 hover:text-white"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            )}
        </div>
      )}

      {/* Find My Photos (Local Selfie Scan Modal) */}
      {isSelfieModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Find My Photos"
          onClick={() => !selfieSearching && setIsSelfieModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[#3f5246]/15 bg-[#faf8f5] p-6 text-center text-[#2c3530] shadow-2xl"
          >
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#eef2ef] text-[#3f5246]">
              <ScanFace className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold">
              Find Your Photos
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#506459]">
              Take or upload a clear selfie. Face matching runs 100% locally on
              your device—your selfie is never uploaded or stored.
            </p>

            <input
              ref={selfieInputRef}
              type="file"
              accept="image/*"
              capture="user"
              disabled={selfieSearching}
              onChange={(e) =>
                handleQuickSelfieSearch(e.target.files?.[0] ?? null)
              }
              className="hidden"
            />

            {selfieSearchError && (
              <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {selfieSearchError}
              </p>
            )}

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={selfieSearching}
                onClick={() => selfieInputRef.current?.click()}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#3f5246] px-5 py-3 text-sm font-semibold text-white shadow-md disabled:opacity-60"
              >
                <Camera className="h-4 w-4" />
                {selfieSearching
                  ? "Scanning Selfie & Matching..."
                  : "Take or Upload Selfie"}
              </button>
              <button
                type="button"
                disabled={selfieSearching}
                onClick={() => setIsSelfieModalOpen(false)}
                className="w-full cursor-pointer rounded-2xl border border-[#3f5246]/15 bg-white px-5 py-2.5 text-xs font-semibold text-[#5f7367]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Selection Drawer & Auto-Lock Submit */}
      {showSelectionUi && isDrawerOpen && (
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
                  Album Selection ({selectionCounterLabel})
                </h2>
                <p className="text-xs text-[#5f7367]">
                  {meta.client_name} · Review covers, notes &amp; complete selection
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
                    Tap the heart icon on your favourite frames, mark album covers with the star icon, and submit once your shortlist is ready.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <ul className="space-y-2.5">
                    {favoritePhotos.map((photo) => {
                      const isCover = coverPhotoIds.includes(photo.id);
                      const noteText = photoNotes[photo.id] ?? "";
                      return (
                        <li
                          key={photo.id}
                          className="rounded-2xl border border-[#3f5246]/12 bg-white p-3"
                        >
                          <div className="flex items-center gap-3">
                            <DriveImage
                              src={photo.gridUrl}
                              fallbackSrc={photo.fallbackGridUrl}
                              alt={photo.name}
                              disableSaveGestures={!meta.allow_downloads}
                              className="h-14 w-14 shrink-0 rounded-xl object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-[#2c3530]">
                                  {photo.name}
                                </span>
                                {isCover && (
                                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                    <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                                    Cover/Frame
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#5f7367]">
                                {photo.category}
                              </div>
                            </div>
                            {canEditSelection && (
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => toggleCoverPhoto(photo.id)}
                                  title="Toggle Cover/Frame"
                                  className={`grid h-8 w-8 cursor-pointer place-items-center rounded-full ${
                                    isCover
                                      ? "bg-amber-100 text-amber-700"
                                      : "text-[#2c3530]/40 hover:bg-[#eef2ef]"
                                  }`}
                                >
                                  <Star
                                    className={`h-4 w-4 ${isCover ? "fill-amber-500" : ""}`}
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleFavorite(photo.id)}
                                  aria-label={`Remove ${photo.name}`}
                                  className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-[#2c3530]/45 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            )}
                          </div>

                          {canEditSelection ? (
                            <input
                              type="text"
                              value={noteText}
                              onChange={(e) =>
                                updatePhotoNote(photo.id, e.target.value)
                              }
                              placeholder="Optional note for this photo..."
                              className="mt-2 w-full rounded-xl border border-[#3f5246]/12 bg-[#faf8f5] px-3 py-1.5 text-[11px] text-[#2c3530] outline-none focus:border-[#3f5246]"
                            />
                          ) : (
                            noteText && (
                              <p className="mt-2 rounded-xl bg-[#faf8f5] px-3 py-1.5 text-[11px] text-[#5f7367]">
                                Note: {noteText}
                              </p>
                            )
                          )}
                        </li>
                      );
                    })}
                  </ul>

                  {canEditSelection ? (
                    <div>
                      <label
                        htmlFor="studio-client-note"
                        className="block text-[11px] font-semibold uppercase tracking-wider text-[#5f7367]"
                      >
                        Note for the Studio (Optional)
                      </label>
                      <textarea
                        id="studio-client-note"
                        rows={3}
                        value={clientNote}
                        onChange={(e) => {
                          setClientNote(e.target.value);
                          try {
                            window.localStorage.setItem(
                              `tp_gallery_client_note_${slug}`,
                              e.target.value,
                            );
                          } catch {
                            // Ignore storage error
                          }
                        }}
                        placeholder="Share album preferences, skin retouching notes, or sequence requests..."
                        className="mt-1.5 w-full rounded-2xl border border-[#3f5246]/15 bg-white p-3 text-xs text-[#2c3530] outline-none focus:border-[#3f5246]"
                      />
                    </div>
                  ) : (
                    clientNote.trim() && (
                      <div className="rounded-2xl border border-[#3f5246]/12 bg-white p-3 text-xs text-[#2c3530]">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#5f7367]">
                          Studio Note
                        </div>
                        <p className="mt-1 text-[#2c3530]/85">{clientNote}</p>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>

            {favoritePhotos.length > 0 && (
              <div className="space-y-2.5 border-t border-[#3f5246]/12 bg-white px-5 py-4">
                {selectionStatus && (
                  <p
                    className={`rounded-xl px-3 py-2 text-xs font-medium ${
                      selectionStatus.type === "saved"
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border border-red-200 bg-red-50 text-red-700"
                    }`}
                  >
                    {selectionStatus.text}
                  </p>
                )}

                {meta.selection_locked ? (
                  <div className="rounded-2xl border border-[#c5b49b]/50 bg-[#faf8f5] px-4 py-3 text-center text-xs font-medium text-[#2c3530]">
                    Album selection completed &amp; locked. Contact our studio if you wish to add more photos.
                  </div>
                ) : (
                  <MagneticButton
                    type="button"
                    disabled={savingSelection}
                    onClick={handleCompleteSelection}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#3f5246] px-5 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#3f5246]/20 transition-transform hover:scale-[1.01] disabled:cursor-wait disabled:opacity-70"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {savingSelection
                      ? "Completing & Locking Selection..."
                      : "Complete & Send Selection →"}
                  </MagneticButton>
                )}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
