import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  Check,
  Copy,
  Cpu,
  Crosshair,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  Heart,
  Image as ImageIcon,
  Info,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  MessageSquare,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  ScanFace,
  SlidersHorizontal,
  Star,
  Trash2,
  Unlock,
  Users,
  X,
} from "lucide-react";
import logoAsset from "@/assets/logo.png";
import cocoonLogoAsset from "@/assets/cocoon/cocoon-logo.png";
import {
  DEFAULT_COVER_FOCAL_POINT,
  extractDriveFolderId,
  normalizeAiEngine,
  normalizeFocalPoint,
  normalizeSlug,
  normalizeSortOrder,
  parseFocalPointCoords,
  sanitizeFileSystemName,
  type AdminGallerySelectionSummary,
  type AdminGallerySummary,
  type AdminGuestRegistrationItem,
  type DriveGalleryCategory,
  type DriveGalleryPhoto,
  type GalleryAiEngine,
  type GalleryBrand,
  type GallerySettingsFields,
  type GallerySortOrder,
  type NormalizedFaceBox,
  type SelectedGalleryFile,
} from "@/lib/galleryHelpers";
import {
  extractPhotoFacesFromBlob,
  extractPhotoFacesFromBoundingBoxes,
} from "@/lib/faceAiBrowser";
import { downloadGuestRegisterQrPng } from "@/lib/qrCodeHelper";
import {
  createAdminGallery,
  deleteAdminFaceIndex,
  deleteAdminGallery,
  deleteAdminGuest,
  deleteAdminSelection,
  fetchAdminDriveOriginal,
  fetchAdminDriveThumbnail,
  getAdminFaceIndex,
  listAdminGalleries,
  listAdminGalleryGuests,
  listAdminGalleryPhotos,
  listAdminGallerySelections,
  notifyAdminGalleryGuests,
  saveAdminFaceIndexAndMatch,
  triggerAwsRekognitionIndex,
  updateAdminGallery,
  updateAdminGalleryCover,
  updateAdminGallerySettings,
  verifyAdminPassword,
} from "@/lib/galleryServerFns";

const ADMIN_SESSION_KEY = "tp_gallery_admin_password";
const SITE_ORIGIN = "https://www.photocrafters.in";

const SUPABASE_SETUP_SQL = `create table if not exists public.client_galleries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  client_name text not null,
  slug text not null unique,
  drive_folder_id text,
  edited_drive_folder_id text,
  brand text not null default 'weddings' check (brand in ('weddings', 'cocoon')),
  pin_code text,
  event_date text,
  cover_photo_id text,
  cover_focal_point text not null default '50% 50%',
  selection_locked boolean not null default false,
  max_selection_limit integer not null default 0,
  allow_downloads boolean not null default true,
  sort_order text not null default 'name_asc',
  selection_deadline text,
  expiry_date text,
  watermark_overlay boolean not null default false,
  watermark_downloads boolean not null default true,
  ai_engine text not null default 'off' check (ai_engine in ('off', 'free', 'pro')),
  face_index_path text,
  face_indexed_at timestamptz,
  live_auto_index boolean not null default false
);
alter table public.client_galleries
  alter column drive_folder_id drop not null,
  add column if not exists edited_drive_folder_id text,
  add column if not exists cover_photo_id text,
  add column if not exists cover_focal_point text not null default '50% 50%',
  add column if not exists selection_locked boolean not null default false,
  add column if not exists max_selection_limit integer not null default 0,
  add column if not exists allow_downloads boolean not null default true,
  add column if not exists sort_order text not null default 'name_asc',
  add column if not exists selection_deadline text,
  add column if not exists expiry_date text,
  add column if not exists watermark_overlay boolean not null default false,
  add column if not exists watermark_downloads boolean not null default true,
  add column if not exists ai_engine text not null default 'off' check (ai_engine in ('off', 'free', 'pro')),
  add column if not exists face_index_path text,
  add column if not exists face_indexed_at timestamptz,
  add column if not exists live_auto_index boolean not null default false;
alter table public.client_galleries enable row level security;

create table if not exists public.guest_registrations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  gallery_id uuid not null references public.client_galleries(id) on delete cascade,
  full_name text not null,
  email text,
  whatsapp_number text,
  notify_email boolean not null default true,
  notify_whatsapp boolean not null default true,
  face_embedding jsonb,
  matched_photo_ids jsonb not null default '[]'::jsonb,
  email_sent_at timestamptz,
  whatsapp_sent_at timestamptz
);
alter table public.guest_registrations enable row level security;

insert into storage.buckets (id, name, public)
values ('face-indexes', 'face-indexes', false)
on conflict (id) do nothing;`;

const SUPABASE_SELECTIONS_SQL = `create table if not exists public.gallery_selections (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  gallery_id uuid not null references public.client_galleries(id) on delete cascade,
  client_name text not null,
  selected_files jsonb not null default '[]'::jsonb,
  client_note text,
  cover_photo_ids jsonb not null default '[]'::jsonb,
  photo_notes jsonb not null default '{}'::jsonb
);
alter table public.gallery_selections
  add column if not exists client_note text,
  add column if not exists cover_photo_ids jsonb not null default '[]'::jsonb,
  add column if not exists photo_notes jsonb not null default '{}'::jsonb;
alter table public.gallery_selections enable row level security;`;

export const Route = createFileRoute("/admin/galleries")({
  head: () => ({
    meta: [
      { title: "Client Gallery Admin | The Photocrafters" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminGalleriesPage,
});

function formatDisplayDate(dateStr: string | null): string | null {
  if (!dateStr) return null;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(dateStr: string): string {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function groupFilesByFolder(
  files: SelectedGalleryFile[],
): [string, SelectedGalleryFile[]][] {
  const map = new Map<string, SelectedGalleryFile[]>();
  for (const file of files) {
    const folder = file.folder || "Gallery";
    const list = map.get(folder) ?? [];
    list.push(file);
    map.set(folder, list);
  }
  return Array.from(map.entries());
}

interface GroupedClientSelection {
  id: string;
  selectionIds: string[];
  latestCreatedAt: string;
  gallery_id: string;
  gallery_slug: string | null;
  client_name: string;
  brand: GalleryBrand;
  submissionCount: number;
  selected_files: SelectedGalleryFile[];
  cover_photo_ids: string[];
  photo_notes: Record<string, string>;
  client_notes: string[];
}

function buildGalleryShareMessage(
  item: AdminGallerySummary,
  mode: "client" | "guest",
): { message: string; hasPin: boolean } {
  const url =
    mode === "guest"
      ? `${SITE_ORIGIN}/g/${item.slug}?mode=view`
      : `${SITE_ORIGIN}/g/${item.slug}`;
  const pin = item.pin_code?.trim() || "";
  const hasPin = Boolean(pin);
  const signOff =
    item.brand === "cocoon"
      ? "Crafted from Cocoon by The Crafters"
      : "Crafted from The Photocrafters";

  if (mode === "guest") {
    const message = hasPin
      ? `Here is the photo gallery for ${item.client_name}! ✨\nOpen the link below and enter the PIN to view the photos:\n\n${url}\nPIN: ${pin}\n\n${signOff}`
      : `Here is the photo gallery for ${item.client_name}! ✨\n\n${url}\n\n${signOff}`;
    return { message, hasPin };
  }

  const message = hasPin
    ? `Here is your photo gallery for ${item.client_name}! ✨\nOpen the link below and enter the PIN to access your photos:\n\n${url}\nPIN: ${pin}\n\n${signOff}`
    : `Here is your photo gallery for ${item.client_name}! ✨\n\n${url}\n\n${signOff}`;
  return { message, hasPin };
}

function AdminGalleriesPage() {
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [galleries, setGalleries] = useState<AdminGallerySummary[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // Saved Client Selections State
  const [selections, setSelections] = useState<AdminGallerySelectionSummary[]>(
    [],
  );
  const [selectionsError, setSelectionsError] = useState<string | null>(null);
  const [selectionFilterGalleryId, setSelectionFilterGalleryId] = useState<
    string | null
  >(null);
  const [copiedSelectionId, setCopiedSelectionId] = useState<string | null>(
    null,
  );
  const [downloadingFileKey, setDownloadingFileKey] = useState<string | null>(
    null,
  );
  const [zipProgress, setZipProgress] = useState<{
    selectionId: string;
    done: number;
    total: number;
  } | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [confirmDeleteSelectionId, setConfirmDeleteSelectionId] = useState<
    string | null
  >(null);
  const [deletingSelectionId, setDeletingSelectionId] = useState<string | null>(
    null,
  );

  // Create / Edit Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [clientName, setClientName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [driveInput, setDriveInput] = useState("");
  const [editedDriveInput, setEditedDriveInput] = useState("");
  const [brand, setBrand] = useState<GalleryBrand>("weddings");
  const [pinCode, setPinCode] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [selectionLocked, setSelectionLocked] = useState(false);
  const [maxSelectionLimit, setMaxSelectionLimit] = useState(0);
  const [allowDownloads, setAllowDownloads] = useState(true);
  const [sortOrder, setSortOrder] = useState<GallerySortOrder>("name_asc");
  const [selectionDeadline, setSelectionDeadline] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [watermarkOverlay, setWatermarkOverlay] = useState(false);
  const [watermarkDownloads, setWatermarkDownloads] = useState(true);
  const [aiEngine, setAiEngine] = useState<GalleryAiEngine>("off");
  const [liveAutoIndex, setLiveAutoIndex] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Live AI, Guest Registrations & Notifications State
  const [guests, setGuests] = useState<AdminGuestRegistrationItem[]>([]);
  const [expandedGuestsGalleryId, setExpandedGuestsGalleryId] = useState<
    string | null
  >(null);
  const [indexingProgress, setIndexingProgress] = useState<{
    galleryId: string;
    done: number;
    total: number;
    stage: string;
  } | null>(null);
  const [notifyingGalleryId, setNotifyingGalleryId] = useState<string | null>(
    null,
  );
  const [deletingIndexGalleryId, setDeletingIndexGalleryId] = useState<
    string | null
  >(null);
  const [qrDownloadingGalleryId, setQrDownloadingGalleryId] = useState<
    string | null
  >(null);
  const [deletingGuestId, setDeletingGuestId] = useState<string | null>(null);
  const [aiInlineWarnings, setAiInlineWarnings] = useState<
    Record<string, string>
  >({});
  const isIndexingRef = useRef(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [expandedControlsId, setExpandedControlsId] = useState<string | null>(
    null,
  );
  const [savingSettingsId, setSavingSettingsId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Hero / Cover Picker Modal State
  const [coverModalGallery, setCoverModalGallery] =
    useState<AdminGallerySummary | null>(null);
  const [coverModalLoading, setCoverModalLoading] = useState(false);
  const [coverModalError, setCoverModalError] = useState<string | null>(null);
  const [coverModalPhotos, setCoverModalPhotos] = useState<DriveGalleryPhoto[]>(
    [],
  );
  const [coverModalCategories, setCoverModalCategories] = useState<
    DriveGalleryCategory[]
  >([]);
  const [coverModalCategoryId, setCoverModalCategoryId] =
    useState<string>("all");
  const [coverSavingId, setCoverSavingId] = useState<string | null>(null);
  const [coverSavedMessage, setCoverSavedMessage] = useState<string | null>(
    null,
  );
  const [draftFocalPoint, setDraftFocalPoint] = useState<string>(
    DEFAULT_COVER_FOCAL_POINT,
  );
  const [savingFocalPoint, setSavingFocalPoint] = useState(false);

  const extractedFolderId = extractDriveFolderId(driveInput);
  const extractedEditedFolderId = extractDriveFolderId(editedDriveInput);

  const groupedSelections = useMemo((): GroupedClientSelection[] => {
    const groups = new Map<
      string,
      {
        base: GroupedClientSelection;
        filesById: Map<string, SelectedGalleryFile>;
        coverSet: Set<string>;
        noteSet: Set<string>;
      }
    >();

    for (const sel of selections) {
      const groupKey =
        sel.gallery_id || sel.gallery_slug || normalizeSlug(sel.client_name);
      let entry = groups.get(groupKey);
      if (!entry) {
        entry = {
          base: {
            id: groupKey,
            selectionIds: [],
            latestCreatedAt: sel.created_at,
            gallery_id: sel.gallery_id,
            gallery_slug: sel.gallery_slug,
            client_name: sel.client_name,
            brand: sel.brand,
            submissionCount: 0,
            selected_files: [],
            cover_photo_ids: [],
            photo_notes: {},
            client_notes: [],
          },
          filesById: new Map(),
          coverSet: new Set(),
          noteSet: new Set(),
        };
        groups.set(groupKey, entry);
      }

      entry.base.selectionIds.push(sel.id);
      entry.base.submissionCount += 1;

      for (const file of sel.selected_files) {
        if (!entry.filesById.has(file.id)) {
          entry.filesById.set(file.id, file);
        }
      }
      for (const coverId of sel.cover_photo_ids) {
        entry.coverSet.add(coverId);
      }
      for (const [fid, noteText] of Object.entries(sel.photo_notes)) {
        if (!entry.base.photo_notes[fid] && noteText.trim()) {
          entry.base.photo_notes[fid] = noteText.trim();
        }
      }
      if (sel.client_note?.trim() && !entry.noteSet.has(sel.client_note.trim())) {
        const cleanNote = sel.client_note.trim();
        entry.noteSet.add(cleanNote);
        entry.base.client_notes.push(cleanNote);
      }
    }

    return Array.from(groups.values()).map((entry) => ({
      ...entry.base,
      selected_files: Array.from(entry.filesById.values()),
      cover_photo_ids: Array.from(entry.coverSet),
    }));
  }, [selections]);

  const selectionCountsByGallery = useMemo(() => {
    const counts = new Map<string, number>();
    for (const grp of groupedSelections) {
      counts.set(grp.gallery_id, grp.selected_files.length);
    }
    return counts;
  }, [groupedSelections]);

  const filteredSelections = useMemo(() => {
    if (!selectionFilterGalleryId) return groupedSelections;
    return groupedSelections.filter(
      (s) => s.gallery_id === selectionFilterGalleryId,
    );
  }, [groupedSelections, selectionFilterGalleryId]);

  const loadGalleries = async (password: string) => {
    setListLoading(true);
    setListError(null);
    setSelectionsError(null);

    const [galleriesRes, selectionsRes, guestsRes] = await Promise.allSettled([
      listAdminGalleries({ data: { password } }),
      listAdminGallerySelections({ data: { password } }),
      listAdminGalleryGuests({ data: { password } }),
    ]);

    if (galleriesRes.status === "fulfilled") {
      setGalleries(galleriesRes.value);
    } else {
      setListError(
        galleriesRes.reason instanceof Error
          ? galleriesRes.reason.message
          : "Failed to load galleries.",
      );
    }

    if (selectionsRes.status === "fulfilled") {
      setSelections(selectionsRes.value);
    } else {
      setSelectionsError(
        selectionsRes.reason instanceof Error
          ? selectionsRes.reason.message
          : "Failed to load client selections.",
      );
    }

    if (guestsRes.status === "fulfilled") {
      setGuests(guestsRes.value);
    }

    setListLoading(false);
  };

  useEffect(() => {
    const saved = window.sessionStorage.getItem(ADMIN_SESSION_KEY);
    if (!saved) return;
    setAuthLoading(true);
    verifyAdminPassword({ data: { password: saved } })
      .then((res) => {
        if (res.ok) {
          setAdminPassword(saved);
          setIsAuthenticated(true);
          return loadGalleries(saved);
        }
        window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
        return undefined;
      })
      .finally(() => setAuthLoading(false));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await verifyAdminPassword({
        data: { password: passwordInput },
      });
      if (!res.ok) {
        setAuthError(res.error ?? "Incorrect admin password.");
        return;
      }
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, passwordInput);
      setAdminPassword(passwordInput);
      setIsAuthenticated(true);
      setPasswordInput("");
      await loadGalleries(passwordInput);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Unable to verify password.",
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    setAdminPassword("");
    setIsAuthenticated(false);
    setGalleries([]);
    setSelections([]);
  };

  const handleClientNameChange = (value: string) => {
    setClientName(value);
    if (!slugTouched && !editingId) {
      setSlug(normalizeSlug(value));
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setClientName("");
    setSlug("");
    setSlugTouched(false);
    setDriveInput("");
    setEditedDriveInput("");
    setBrand("weddings");
    setPinCode("");
    setEventDate("");
    setSelectionLocked(false);
    setMaxSelectionLimit(0);
    setAllowDownloads(true);
    setSortOrder("name_asc");
    setSelectionDeadline("");
    setExpiryDate("");
    setWatermarkOverlay(false);
    setWatermarkDownloads(true);
    setAiEngine("off");
    setLiveAutoIndex(false);
    setFormError(null);
  };

  const handleEditStart = (item: AdminGallerySummary) => {
    setEditingId(item.id);
    setClientName(item.client_name);
    setSlug(item.slug);
    setSlugTouched(true);
    setDriveInput(item.drive_folder_id ?? "");
    setEditedDriveInput(item.edited_drive_folder_id ?? "");
    setBrand(item.brand);
    setPinCode(item.pin_code ?? "");
    setEventDate(item.event_date ?? "");
    setSelectionLocked(item.selection_locked);
    setMaxSelectionLimit(item.max_selection_limit);
    setAllowDownloads(item.allow_downloads);
    setSortOrder(item.sort_order);
    setSelectionDeadline(item.selection_deadline ?? "");
    setExpiryDate(item.expiry_date ?? "");
    setWatermarkOverlay(item.watermark_overlay);
    setWatermarkDownloads(item.watermark_downloads);
    setAiEngine(normalizeAiEngine(item.ai_engine));
    setLiveAutoIndex(Boolean(item.live_auto_index));
    setFormError(null);
    setFormSuccess(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!driveInput.trim() && !editedDriveInput.trim()) {
      setFormError(
        "Please provide at least one Google Drive folder link (All Photos or Edited Photos).",
      );
      return;
    }

    setSubmitting(true);

    try {
      if (editingId) {
        const updated = await updateAdminGallery({
          data: {
            password: adminPassword,
            id: editingId,
            clientName,
            slug,
            driveFolderInput: driveInput,
            editedDriveFolderInput: editedDriveInput,
            brand,
            pinCode: pinCode || undefined,
            eventDate: eventDate || undefined,
            selectionLocked,
            maxSelectionLimit,
            allowDownloads,
            sortOrder,
            selectionDeadline: selectionDeadline || undefined,
            expiryDate: expiryDate || undefined,
            watermarkOverlay,
            watermarkDownloads,
            aiEngine,
            liveAutoIndex,
          },
        });
        setGalleries((prev) =>
          prev.map((g) => (g.id === updated.id ? updated : g)),
        );
        setFormSuccess(`Updated gallery "${updated.client_name}".`);
        resetForm();
      } else {
        const created = await createAdminGallery({
          data: {
            password: adminPassword,
            clientName,
            slug,
            driveFolderInput: driveInput,
            editedDriveFolderInput: editedDriveInput,
            brand,
            pinCode: pinCode || undefined,
            eventDate: eventDate || undefined,
            selectionLocked,
            maxSelectionLimit,
            allowDownloads,
            sortOrder,
            selectionDeadline: selectionDeadline || undefined,
            expiryDate: expiryDate || undefined,
            watermarkOverlay,
            watermarkDownloads,
            aiEngine,
            liveAutoIndex,
          },
        });
        setGalleries((prev) => [created, ...prev]);
        setFormSuccess(
          `Gallery created! Client link ready at ${SITE_ORIGIN}/g/${created.slug}`,
        );
        resetForm();
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save gallery.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 2800);
  };

  const handleCopyShareMessage = async (
    item: AdminGallerySummary,
    mode: "client" | "guest",
  ) => {
    const key = `${mode}:${item.id}`;
    const { message, hasPin } = buildGalleryShareMessage(item, mode);
    const toast =
      mode === "guest"
        ? hasPin
          ? "Guest link, PIN & message copied!"
          : "Guest link & message copied!"
        : hasPin
          ? "Client link, PIN & message copied!"
          : "Client link & message copied!";

    try {
      await navigator.clipboard.writeText(message);
      setCopiedKey(key);
      showToast(toast);
      setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2200);
    } catch {
      window.prompt("Copy gallery share message:", message);
    }
  };

  const handleQuickSettingsUpdate = async (
    galleryId: string,
    patch: Partial<GallerySettingsFields>,
  ) => {
    setSavingSettingsId(galleryId);
    setListError(null);
    if (patch.ai_engine !== undefined) {
      setIndexingProgress((curr) =>
        curr?.galleryId === galleryId ? null : curr,
      );
      if (patch.ai_engine !== "pro") {
        setAiInlineWarnings((prev) => {
          if (!prev[galleryId]) return prev;
          const next = { ...prev };
          delete next[galleryId];
          return next;
        });
      }
    }
    try {
      const updated = await updateAdminGallerySettings({
        data: { password: adminPassword, id: galleryId, patch },
      });
      setGalleries((prev) =>
        prev.map((g) => (g.id === updated.id ? updated : g)),
      );
    } catch (err) {
      setListError(
        err instanceof Error
          ? err.message
          : "Failed to update gallery settings.",
      );
    } finally {
      setSavingSettingsId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await deleteAdminGallery({ data: { password: adminPassword, id } });
      setGalleries((prev) => prev.filter((g) => g.id !== id));
      setGuests((prev) => prev.filter((guest) => guest.gallery_id !== id));
      setSelections((prev) => prev.filter((sel) => sel.gallery_id !== id));
      setConfirmDeleteId(null);
      if (editingId === id) {
        resetForm();
      }
      if (res.warnings.length > 0) {
        showToast(`Deleted gallery (${res.warnings[0]})`);
      } else {
        showToast("Gallery & AI index deleted (Google Drive untouched).");
      }
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : "Failed to delete gallery.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownloadGuestQr = async (item: AdminGallerySummary) => {
    setQrDownloadingGalleryId(item.id);
    try {
      await downloadGuestRegisterQrPng({
        clientName: item.client_name,
        slug: item.slug,
        brand: item.brand,
      });
      showToast(`Downloaded Guest QR for ${item.client_name}`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to generate QR code.",
      );
    } finally {
      setQrDownloadingGalleryId(null);
    }
  };

  const handleIndexFacesAndMatch = async (
    item: AdminGallerySummary,
    options?: { silentIfNoNew?: boolean },
  ) => {
    if (item.ai_engine === "off") {
      showToast("Set AI Engine to Free AI or Pro AI first.");
      return;
    }
    if (isIndexingRef.current) return;

    isIndexingRef.current = true;
    setListError(null);
    setAiInlineWarnings((prev) => {
      if (!prev[item.id]) return prev;
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    setIndexingProgress({
      galleryId: item.id,
      done: 0,
      total: 0,
      stage: "Syncing Google Drive...",
    });

    try {
      const [photosRes, existingIndex] = await Promise.all([
        listAdminGalleryPhotos({
          data: {
            password: adminPassword,
            driveFolderInput: item.drive_folder_id ?? "",
            editedDriveFolderInput: item.edited_drive_folder_id ?? "",
          },
        }),
        getAdminFaceIndex({
          data: { password: adminPassword, galleryId: item.id },
        }),
      ]);

      const sameEngineIndex =
        existingIndex && existingIndex.engine === item.ai_engine
          ? existingIndex
          : null;
      const unindexedPhotos = photosRes.photos.filter(
        (p) => !sameEngineIndex?.photos?.[p.id],
      );

      if (unindexedPhotos.length === 0 && options?.silentIfNoNew) {
        return;
      }

      const newPhotoEmbeddings: Record<string, number[][]> = {};
      const newPhotoBoxes: Record<string, NormalizedFaceBox[]> = {};

      if (unindexedPhotos.length > 0) {
        if (item.ai_engine === "pro") {
          setIndexingProgress({
            galleryId: item.id,
            done: 0,
            total: unindexedPhotos.length,
            stage: "AWS Rekognition indexing...",
          });
          const rekRes = await triggerAwsRekognitionIndex({
            data: {
              password: adminPassword,
              galleryId: item.id,
              photoIds: unindexedPhotos.map((p) => p.id),
            },
          });

          if (
            rekRes.newlyIndexedCount === 0 &&
            rekRes.errors.length > 0 &&
            rekRes.errors.some((e) => /AWS|credentials|secret|key/i.test(e))
          ) {
            throw new Error(rekRes.errors[0]);
          }

          let processed = 0;
          for (const photo of unindexedPhotos) {
            const boxes = rekRes.faceBoxesByPhoto[photo.id] ?? [];
            if (boxes.length > 0) {
              try {
                const thumbRes = await fetchAdminDriveThumbnail({
                  data: { password: adminPassword, fileId: photo.id },
                });
                const blob = await thumbRes.blob();
                const faceData = await extractPhotoFacesFromBoundingBoxes(
                  blob,
                  boxes,
                );
                newPhotoEmbeddings[photo.id] = faceData.embeddings;
                newPhotoBoxes[photo.id] = faceData.boxes;
              } catch {
                newPhotoEmbeddings[photo.id] = [];
                newPhotoBoxes[photo.id] = [];
              }
            } else {
              newPhotoEmbeddings[photo.id] = [];
              newPhotoBoxes[photo.id] = [];
            }
            processed += 1;
            setIndexingProgress({
              galleryId: item.id,
              done: processed,
              total: unindexedPhotos.length,
              stage: "Syncing AWS faces...",
            });
          }
        } else {
          let processed = 0;
          for (const photo of unindexedPhotos) {
            setIndexingProgress({
              galleryId: item.id,
              done: processed,
              total: unindexedPhotos.length,
              stage: `Browser AI (${processed + 1}/${unindexedPhotos.length})`,
            });
            try {
              const thumbRes = await fetchAdminDriveThumbnail({
                data: { password: adminPassword, fileId: photo.id },
              });
              const blob = await thumbRes.blob();
              const faceData = await extractPhotoFacesFromBlob(blob);
              newPhotoEmbeddings[photo.id] = faceData.embeddings;
              newPhotoBoxes[photo.id] = faceData.boxes;
            } catch {
              newPhotoEmbeddings[photo.id] = [];
              newPhotoBoxes[photo.id] = [];
            }
            processed += 1;
          }
        }
      }

      setIndexingProgress({
        galleryId: item.id,
        done: unindexedPhotos.length,
        total: unindexedPhotos.length,
        stage: "Matching guests...",
      });

      const saved = await saveAdminFaceIndexAndMatch({
        data: {
          password: adminPassword,
          galleryId: item.id,
          engine: item.ai_engine,
          newPhotoEmbeddings,
          newPhotoBoxes,
        },
      });

      setGalleries((prev) =>
        prev.map((g) =>
          g.id === item.id
            ? {
                ...g,
                face_index_path: saved.faceIndexPath,
                face_indexed_at: saved.faceIndexedAt,
              }
            : g,
        ),
      );
      setGuests((prev) => [
        ...prev.filter((guest) => guest.gallery_id !== item.id),
        ...saved.guests,
      ]);

      showToast(
        `Indexed ${unindexedPhotos.length} new photos (${saved.totalIndexedPhotos} total) · Matched ${saved.guests.length} guests.`,
      );
    } catch (err) {
      const rawMsg =
        err instanceof Error ? err.message : "Failed to index faces.";
      const isMissingAwsKeys =
        item.ai_engine === "pro" &&
        /AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY|MissingCredentials|UnrecognizedClientException|InvalidClientTokenId|AccessDenied|Edge Function/i.test(
          rawMsg,
        );
      if (isMissingAwsKeys) {
        const friendly =
          "Pro AI requires AWS keys in Supabase Secrets. Switch to Free AI (Browser) to index now.";
        setAiInlineWarnings((prev) => ({ ...prev, [item.id]: friendly }));
        showToast(friendly);
      } else {
        setListError(rawMsg);
      }
    } finally {
      isIndexingRef.current = false;
      setIndexingProgress(null);
    }
  };

  // Optional Live Auto-Index polling for event galleries with live_auto_index = true
  useEffect(() => {
    if (!isAuthenticated || !adminPassword) return;
    const liveGalleries = galleries.filter(
      (g) => g.live_auto_index && g.ai_engine !== "off",
    );
    if (liveGalleries.length === 0) return;

    const timer = setInterval(() => {
      if (isIndexingRef.current) return;
      const target = liveGalleries[0];
      if (target) {
        void handleIndexFacesAndMatch(target, { silentIfNoNew: true });
      }
    }, 45000);

    return () => clearInterval(timer);
  }, [isAuthenticated, adminPassword, galleries]);

  const handleNotifyAllGuests = async (item: AdminGallerySummary) => {
    setNotifyingGalleryId(item.id);
    setListError(null);
    try {
      const res = await notifyAdminGalleryGuests({
        data: { password: adminPassword, galleryId: item.id },
      });
      const updatedGuests = await listAdminGalleryGuests({
        data: { password: adminPassword, galleryId: item.id },
      });
      setGuests((prev) => [
        ...prev.filter((g) => g.gallery_id !== item.id),
        ...updatedGuests,
      ]);
      const warnSuffix =
        res.errors.length > 0 ? ` (${res.errors[0]})` : "";
      showToast(
        `Sent ${res.emailsSent} emails & ${res.whatsappsSent} WhatsApp alerts${warnSuffix}`,
      );
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : "Failed to notify guests.",
      );
    } finally {
      setNotifyingGalleryId(null);
    }
  };

  const handleDeleteFaceIndex = async (item: AdminGallerySummary) => {
    setDeletingIndexGalleryId(item.id);
    setListError(null);
    setIndexingProgress((curr) => (curr?.galleryId === item.id ? null : curr));
    setAiInlineWarnings((prev) => {
      if (!prev[item.id]) return prev;
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    try {
      const res = await deleteAdminFaceIndex({
        data: { password: adminPassword, galleryId: item.id },
      });
      setGalleries((prev) =>
        prev.map((g) =>
          g.id === item.id
            ? { ...g, face_index_path: null, face_indexed_at: null }
            : g,
        ),
      );
      setGuests((prev) =>
        prev.map((g) =>
          g.gallery_id === item.id ? { ...g, matched_photo_ids: [] } : g,
        ),
      );
      showToast(
        res.warnings.length > 0
          ? `Face index cleared (${res.warnings[0]})`
          : "Face index & guest matches cleared.",
      );
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : "Failed to delete face index.",
      );
    } finally {
      setDeletingIndexGalleryId(null);
    }
  };

  const handleDeleteGuest = async (guestId: string) => {
    setDeletingGuestId(guestId);
    try {
      await deleteAdminGuest({ data: { password: adminPassword, guestId } });
      setGuests((prev) => prev.filter((g) => g.id !== guestId));
      showToast("Guest removed.");
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : "Failed to remove guest.",
      );
    } finally {
      setDeletingGuestId(null);
    }
  };

  const handleOpenCoverModal = async (item: AdminGallerySummary) => {
    setCoverModalGallery(item);
    setDraftFocalPoint(normalizeFocalPoint(item.cover_focal_point));
    setCoverModalLoading(true);
    setCoverModalError(null);
    setCoverModalPhotos([]);
    setCoverModalCategories([]);
    setCoverModalCategoryId("all");
    setCoverSavedMessage(null);

    try {
      const res = await listAdminGalleryPhotos({
        data: {
          password: adminPassword,
          driveFolderInput: item.drive_folder_id ?? "",
          editedDriveFolderInput: item.edited_drive_folder_id ?? "",
        },
      });
      setCoverModalCategories(res.categories);
      setCoverModalPhotos(res.photos);
    } catch (err) {
      setCoverModalError(
        err instanceof Error
          ? err.message
          : "Unable to load Google Drive photos for this folder.",
      );
    } finally {
      setCoverModalLoading(false);
    }
  };

  const handleSaveCoverPhoto = async (photoId: string | null) => {
    if (!coverModalGallery) return;
    setCoverSavingId(photoId ?? "reset");
    setCoverModalError(null);
    setCoverSavedMessage(null);

    try {
      const updated = await updateAdminGalleryCover({
        data: {
          password: adminPassword,
          id: coverModalGallery.id,
          coverPhotoId: photoId,
          coverFocalPoint: DEFAULT_COVER_FOCAL_POINT,
        },
      });
      setGalleries((prev) =>
        prev.map((g) => (g.id === updated.id ? updated : g)),
      );
      setCoverModalGallery(updated);
      setDraftFocalPoint(normalizeFocalPoint(updated.cover_focal_point));
      setCoverSavedMessage(
        photoId
          ? "Hero cover saved! Click the photo above to fine-tune the focal point."
          : "Reset hero cover to the first photo in the folder.",
      );
    } catch (err) {
      setCoverModalError(
        err instanceof Error ? err.message : "Failed to update cover photo.",
      );
    } finally {
      setCoverSavingId(null);
    }
  };

  const handleSaveFocalPoint = async (focalPointValue: string) => {
    if (!coverModalGallery) return;
    const normalized = normalizeFocalPoint(focalPointValue);
    setDraftFocalPoint(normalized);
    setSavingFocalPoint(true);
    setCoverModalError(null);

    try {
      const updated = await updateAdminGalleryCover({
        data: {
          password: adminPassword,
          id: coverModalGallery.id,
          coverPhotoId: coverModalGallery.cover_photo_id,
          coverFocalPoint: normalized,
        },
      });
      setGalleries((prev) =>
        prev.map((g) => (g.id === updated.id ? updated : g)),
      );
      setCoverModalGallery(updated);
      setDraftFocalPoint(normalizeFocalPoint(updated.cover_focal_point));
      setCoverSavedMessage(`Hero focal point saved (${normalized}).`);
    } catch (err) {
      setCoverModalError(
        err instanceof Error
          ? err.message
          : "Failed to save hero focal point.",
      );
    } finally {
      setSavingFocalPoint(false);
    }
  };

  const handleFocalPointClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(
      0,
      Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 100)),
    );
    const y = Math.max(
      0,
      Math.min(100, Math.round(((e.clientY - rect.top) / rect.height) * 100)),
    );
    const nextFocal = `${x}% ${y}%`;
    void handleSaveFocalPoint(nextFocal);
  };

  const handleCopySelectionFilenames = async (
    selection: GroupedClientSelection,
  ) => {
    const groups = groupFilesByFolder(selection.selected_files);
    const text =
      groups.length <= 1
        ? selection.selected_files.map((f) => f.name).join("\n")
        : groups
            .map(
              ([folder, files]) =>
                `[${folder}]\n${files.map((f) => f.name).join("\n")}`,
            )
            .join("\n\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopiedSelectionId(selection.id);
      setTimeout(() => {
        setCopiedSelectionId((cur) => (cur === selection.id ? null : cur));
      }, 2200);
    } catch {
      window.prompt("Copy selected filenames:", text);
    }
  };

  const handleDownloadSingleOriginal = async (
    selectionId: string,
    file: SelectedGalleryFile,
  ) => {
    const key = `${selectionId}:${file.id}`;
    setDownloadingFileKey(key);
    setDownloadError(null);
    try {
      const response = await fetchAdminDriveOriginal({
        data: {
          password: adminPassword,
          fileId: file.id,
          fileName: file.name,
        },
      });
      const blob = await response.blob();
      triggerBlobDownload(blob, file.name);
    } catch (err) {
      setDownloadError(
        err instanceof Error
          ? err.message
          : `Failed to download original "${file.name}".`,
      );
    } finally {
      setDownloadingFileKey(null);
    }
  };

  const handleDownloadSelectionZip = async (
    selection: GroupedClientSelection,
  ) => {
    if (selection.selected_files.length === 0 || zipProgress) return;
    setDownloadError(null);
    setZipProgress({
      selectionId: selection.id,
      done: 0,
      total: selection.selected_files.length,
    });

    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      const usedPaths = new Set<string>();
      let completed = 0;

      const matchedGallery = galleries.find(
        (g) => g.id === selection.gallery_id,
      );
      const safeTitle = sanitizeFileSystemName(
        matchedGallery?.client_name ?? selection.client_name,
        "Client Gallery",
      );

      const makeUniquePath = (folderName: string, fileName: string) => {
        const trimmedFolder = folderName.trim();
        const isGenericRoot =
          !trimmedFolder ||
          trimmedFolder.toLowerCase() === "gallery" ||
          trimmedFolder.toLowerCase() === safeTitle.toLowerCase();
        const cleanSubfolder = isGenericRoot
          ? ""
          : sanitizeFileSystemName(trimmedFolder, "");
        const cleanFile =
          fileName.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").trim() ||
          "photo.jpg";
        const baseFolder = cleanSubfolder
          ? `${safeTitle}/${cleanSubfolder}`
          : safeTitle;
        let candidate = `${baseFolder}/${cleanFile}`;
        let counter = 1;
        while (usedPaths.has(candidate)) {
          const dotIdx = cleanFile.lastIndexOf(".");
          const stem = dotIdx > 0 ? cleanFile.slice(0, dotIdx) : cleanFile;
          const ext = dotIdx > 0 ? cleanFile.slice(dotIdx) : "";
          const numbered = `${stem} (${counter})${ext}`;
          candidate = `${baseFolder}/${numbered}`;
          counter += 1;
        }
        usedPaths.add(candidate);
        return candidate;
      };

      const queue = [...selection.selected_files];
      const concurrency = Math.min(3, queue.length);

      await Promise.all(
        Array.from({ length: concurrency }, async () => {
          while (queue.length > 0) {
            const file = queue.shift();
            if (!file) break;
            const res = await fetchAdminDriveOriginal({
              data: {
                password: adminPassword,
                fileId: file.id,
                fileName: file.name,
              },
            });
            const buffer = await res.arrayBuffer();
            const zipPath = makeUniquePath(file.folder, file.name);
            zip.file(zipPath, buffer);
            completed += 1;
            setZipProgress({
              selectionId: selection.id,
              done: completed,
              total: selection.selected_files.length,
            });
          }
        }),
      );

      const zipBlob = await zip.generateAsync({ type: "blob" });
      triggerBlobDownload(zipBlob, `${safeTitle} - Selected.zip`);
    } catch (err) {
      setDownloadError(
        err instanceof Error
          ? err.message
          : "Failed to bundle originals into ZIP.",
      );
    } finally {
      setZipProgress(null);
    }
  };

  const handleDeleteSelectionGroup = async (
    groupId: string,
    selectionIds: string[],
  ) => {
    setDeletingSelectionId(groupId);
    try {
      await Promise.all(
        selectionIds.map((id) =>
          deleteAdminSelection({ data: { password: adminPassword, id } }),
        ),
      );
      const deletedSet = new Set(selectionIds);
      setSelections((prev) => prev.filter((s) => !deletedSet.has(s.id)));
      setConfirmDeleteSelectionId(null);
    } catch (err) {
      setSelectionsError(
        err instanceof Error ? err.message : "Failed to delete selection.",
      );
    } finally {
      setDeletingSelectionId(null);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8f5] px-4 text-[#2c3530]">
        <div className="w-full max-w-md rounded-3xl border border-[#3f5246]/15 bg-white p-8 shadow-xl shadow-[#3f5246]/5">
          <div className="flex items-center justify-center gap-3">
            <img
              src={logoAsset}
              alt="The Photocrafters"
              className="h-10 w-10 object-contain"
            />
            <span className="font-display text-xl font-semibold text-[#3f5246]">
              the photocrafters
            </span>
          </div>

          <div className="mt-6 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef2ef] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#3f5246]">
              <Lock className="h-3 w-3" />
              Studio Portal
            </span>
            <h1 className="mt-3 font-display text-2xl font-semibold text-[#2c3530]">
              Client Gallery Admin
            </h1>
            <p className="mt-1.5 text-sm text-[#2c3530]/65">
              Sign in with your studio admin password to create and manage client Drive galleries.
            </p>
          </div>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold uppercase tracking-wider text-[#5f7367]"
              >
                Admin Password
              </label>
              <div className="relative mt-2">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  required
                  autoFocus
                  placeholder="Enter GALLERY_ADMIN_PASSWORD"
                  className="w-full rounded-2xl border border-[#3f5246]/20 bg-[#faf8f5] py-3 pr-11 pl-4 text-sm text-[#2c3530] outline-none transition-colors focus:border-[#3f5246] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-[#5f7367] transition-colors hover:text-[#3f5246]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {authError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full cursor-pointer rounded-2xl bg-[#3f5246] px-5 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#3f5246]/15 transition-transform hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {authLoading ? "Verifying..." : "Unlock Gallery Portal →"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#2c3530]">
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#2c3530] px-5 py-2.5 text-xs font-semibold text-white shadow-xl"
        >
          {toastMessage}
        </div>
      )}

      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#3f5246]/10 bg-[#faf8f5]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src={logoAsset}
              alt="The Photocrafters"
              className="h-9 w-9 object-contain"
            />
            <div>
              <div className="font-display text-base font-semibold text-[#2c3530] sm:text-lg">
                Client Gallery Admin
              </div>
              <div className="text-[11px] text-[#5f7367]">
                Google Drive Live Sync · Weddings &amp; Cocoon
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadGalleries(adminPassword)}
              disabled={listLoading}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#3f5246]/20 bg-white px-3.5 py-2 text-xs font-semibold text-[#3f5246] transition-colors hover:bg-[#eef2ef]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${listLoading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#3f5246]/20 bg-white px-3.5 py-2 text-xs font-semibold text-[#2c3530]/75 transition-colors hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        {/* Drive Sharing Reminder Banner */}
        <div className="flex items-start gap-3.5 rounded-2xl border border-[#c5b49b]/60 bg-[#eef2ef] px-5 py-4 text-sm text-[#2c3530]">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#3f5246]" />
          <div>
            <div className="font-semibold text-[#3f5246]">
              Google Drive Sharing Reminder
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-[#2c3530]/80 sm:text-sm">
              Every Google Drive folder must be set to{" "}
              <strong>&ldquo;Anyone with the link can view&rdquo;</strong>{" "}
              (Viewer access). Any sub-folders inside (e.g.,{" "}
              <em>Engagement</em>, <em>Haldi</em>, <em>Wedding</em>,{" "}
              <em>Baptism</em>) automatically become Event Category tabs, and
              photos added or removed in Drive update live.
            </p>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Create / Edit Gallery Form */}
          <section className="lg:col-span-5">
            <div className="rounded-3xl border border-[#3f5246]/12 bg-white p-6 shadow-sm sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-semibold text-[#2c3530]">
                  {editingId ? "Edit Client Gallery" : "Create Client Gallery"}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="cursor-pointer text-xs font-semibold text-[#5f7367] underline underline-offset-4 hover:text-[#3f5246]"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="client-name"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#5f7367]"
                  >
                    Client Name *
                  </label>
                  <input
                    id="client-name"
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => handleClientNameChange(e.target.value)}
                    placeholder="e.g., Philip Wedding"
                    className="mt-1.5 w-full rounded-2xl border border-[#3f5246]/20 bg-[#faf8f5] px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#3f5246] focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="gallery-slug"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#5f7367]"
                  >
                    Custom URL Slug *
                  </label>
                  <div className="mt-1.5 flex items-center overflow-hidden rounded-2xl border border-[#3f5246]/20 bg-[#faf8f5] focus-within:border-[#3f5246] focus-within:bg-white">
                    <span className="border-r border-[#3f5246]/12 bg-[#eef2ef]/60 px-3 py-2.5 text-xs font-medium text-[#5f7367]">
                      /g/
                    </span>
                    <input
                      id="gallery-slug"
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setSlug(normalizeSlug(e.target.value));
                      }}
                      placeholder="philip-wedding"
                      className="w-full bg-transparent px-3 py-2.5 text-sm outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-3 rounded-2xl border border-[#3f5246]/12 bg-[#faf8f5]/70 p-3.5">
                  <div>
                    <label
                      htmlFor="drive-folder"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#5f7367]"
                    >
                      All Photos / Raw Gallery Drive Link
                    </label>
                    <input
                      id="drive-folder"
                      type="text"
                      value={driveInput}
                      onChange={(e) => setDriveInput(e.target.value)}
                      placeholder="https://drive.google.com/drive/folders/..."
                      className="mt-1.5 w-full rounded-2xl border border-[#3f5246]/20 bg-white px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#3f5246]"
                    />
                    {driveInput.trim() && (
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                        <FolderOpen className="h-3.5 w-3.5 text-[#5f7367]" />
                        {extractedFolderId ? (
                          <span className="text-[#3f5246]">
                            Raw Folder ID:{" "}
                            <code className="rounded bg-[#eef2ef] px-1.5 py-0.5 font-mono text-[11px]">
                              {extractedFolderId}
                            </code>
                          </span>
                        ) : (
                          <span className="text-amber-700">
                            Could not detect a valid Drive folder ID yet.
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="edited-drive-folder"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#5f7367]"
                    >
                      Edited Photos Drive Link
                    </label>
                    <input
                      id="edited-drive-folder"
                      type="text"
                      value={editedDriveInput}
                      onChange={(e) => setEditedDriveInput(e.target.value)}
                      placeholder="https://drive.google.com/drive/folders/..."
                      className="mt-1.5 w-full rounded-2xl border border-[#3f5246]/20 bg-white px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#3f5246]"
                    />
                    {editedDriveInput.trim() && (
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                        <FolderOpen className="h-3.5 w-3.5 text-[#5f7367]" />
                        {extractedEditedFolderId ? (
                          <span className="text-[#3f5246]">
                            Edited Folder ID:{" "}
                            <code className="rounded bg-[#eef2ef] px-1.5 py-0.5 font-mono text-[11px]">
                              {extractedEditedFolderId}
                            </code>
                          </span>
                        ) : (
                          <span className="text-amber-700">
                            Could not detect a valid Edited Drive folder ID yet.
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] leading-relaxed text-[#5f7367]">
                    Save at least one link: <strong>Edited only</strong> hides raw photos &amp; selection; <strong>Both links</strong> opens Edited Photos first with an All Photos tab.
                  </p>
                </div>

                <div>
                  <span className="block text-xs font-semibold uppercase tracking-wider text-[#5f7367]">
                    Brand Theme *
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setBrand("weddings")}
                      className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-all ${
                        brand === "weddings"
                          ? "border-[#3f5246] bg-[#eef2ef] ring-1 ring-[#3f5246]"
                          : "border-[#3f5246]/15 bg-[#faf8f5] hover:border-[#3f5246]/40"
                      }`}
                    >
                      <img
                        src={logoAsset}
                        alt="The Photocrafters"
                        className="h-7 w-auto object-contain"
                      />
                      <span className="text-[11px] font-semibold text-[#2c3530]">
                        The Photocrafters
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setBrand("cocoon")}
                      className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-all ${
                        brand === "cocoon"
                          ? "border-[#3f5246] bg-[#faf8f5] ring-1 ring-[#3f5246]"
                          : "border-[#3f5246]/15 bg-[#faf8f5] hover:border-[#3f5246]/40"
                      }`}
                    >
                      <img
                        src={cocoonLogoAsset}
                        alt="Cocoon by The Crafters"
                        className="h-7 w-auto object-contain"
                      />
                      <span className="text-[11px] font-semibold text-[#2c3530]">
                        Cocoon by The Crafters
                      </span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="client-pin"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#5f7367]"
                    >
                      4-Digit PIN (Optional)
                    </label>
                    <input
                      id="client-pin"
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={pinCode}
                      onChange={(e) =>
                        setPinCode(e.target.value.replace(/\D/g, "").slice(0, 4))
                      }
                      placeholder="Leave blank = open"
                      className="mt-1.5 w-full rounded-2xl border border-[#3f5246]/20 bg-[#faf8f5] px-4 py-2.5 text-sm tracking-widest outline-none transition-colors focus:border-[#3f5246] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="event-date"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#5f7367]"
                    >
                      Event Date (Optional)
                    </label>
                    <input
                      id="event-date"
                      type="date"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="mt-1.5 w-full rounded-2xl border border-[#3f5246]/20 bg-[#faf8f5] px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#3f5246] focus:bg-white"
                    />
                  </div>
                </div>

                {/* Access, Sorting & Watermark Settings */}
                <div className="space-y-3 rounded-2xl border border-[#3f5246]/12 bg-[#faf8f5] p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5f7367]">
                    Gallery Rules &amp; Watermark Options
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="form-sort-order"
                        className="block text-[11px] font-semibold text-[#5f7367]"
                      >
                        Default Sort Order
                      </label>
                      <select
                        id="form-sort-order"
                        value={sortOrder}
                        onChange={(e) =>
                          setSortOrder(normalizeSortOrder(e.target.value))
                        }
                        className="mt-1 w-full rounded-xl border border-[#3f5246]/20 bg-white px-3 py-2 text-xs font-medium text-[#2c3530] outline-none"
                      >
                        <option value="name_asc">Name A–Z</option>
                        <option value="name_desc">Name Z–A</option>
                        <option value="newest">Newest First</option>
                        <option value="oldest">Oldest First</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="form-max-limit"
                        className="block text-[11px] font-semibold text-[#5f7367]"
                      >
                        Max Selection Limit (0 = Unlimited)
                      </label>
                      <input
                        id="form-max-limit"
                        type="number"
                        min={0}
                        value={maxSelectionLimit}
                        onChange={(e) =>
                          setMaxSelectionLimit(
                            Math.max(0, Number.parseInt(e.target.value || "0", 10) || 0),
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-[#3f5246]/20 bg-white px-3 py-2 text-xs text-[#2c3530] outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="form-deadline"
                        className="block text-[11px] font-semibold text-[#5f7367]"
                      >
                        Selection Deadline (Optional)
                      </label>
                      <input
                        id="form-deadline"
                        type="date"
                        value={selectionDeadline}
                        onChange={(e) => setSelectionDeadline(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#3f5246]/20 bg-white px-3 py-2 text-xs text-[#2c3530] outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="form-expiry"
                        className="block text-[11px] font-semibold text-[#5f7367]"
                      >
                        Gallery Expiry Date (Optional)
                      </label>
                      <input
                        id="form-expiry"
                        type="date"
                        value={expiryDate}
                        onChange={(e) => setExpiryDate(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#3f5246]/20 bg-white px-3 py-2 text-xs text-[#2c3530] outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#2c3530]">
                      <input
                        type="checkbox"
                        checked={allowDownloads}
                        onChange={(e) => setAllowDownloads(e.target.checked)}
                        className="h-4 w-4 accent-[#3f5246]"
                      />
                      Allow Downloads
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#2c3530]">
                      <input
                        type="checkbox"
                        checked={watermarkDownloads}
                        onChange={(e) => setWatermarkDownloads(e.target.checked)}
                        className="h-4 w-4 accent-[#3f5246]"
                      />
                      Watermark Downloads
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#2c3530]">
                      <input
                        type="checkbox"
                        checked={watermarkOverlay}
                        onChange={(e) => setWatermarkOverlay(e.target.checked)}
                        className="h-4 w-4 accent-[#3f5246]"
                      />
                      Watermark Preview Overlay
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#2c3530]">
                      <input
                        type="checkbox"
                        checked={selectionLocked}
                        onChange={(e) => setSelectionLocked(e.target.checked)}
                        className="h-4 w-4 accent-[#3f5246]"
                      />
                      Lock Selection
                    </label>
                  </div>

                  {/* Per-Gallery AI Engine Selector */}
                  <div className="border-t border-[#3f5246]/10 pt-3">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#5f7367]">
                      AI Face Recognition Engine
                    </span>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: "off", label: "Off", sub: "Standard" },
                          { id: "free", label: "Free AI", sub: "Browser" },
                          { id: "pro", label: "Pro AI", sub: "AWS Cloud" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAiEngine(opt.id)}
                          className={`cursor-pointer rounded-xl border px-2.5 py-2 text-center transition-colors ${
                            aiEngine === opt.id
                              ? "border-[#3f5246] bg-[#3f5246] text-white"
                              : "border-[#3f5246]/15 bg-white text-[#2c3530] hover:bg-[#eef2ef]"
                          }`}
                        >
                          <div className="text-xs font-semibold">{opt.label}</div>
                          <div
                            className={`text-[10px] ${
                              aiEngine === opt.id
                                ? "text-white/80"
                                : "text-[#5f7367]"
                            }`}
                          >
                            {opt.sub}
                          </div>
                        </button>
                      ))}
                    </div>
                    {aiEngine !== "off" && (
                      <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-xs font-medium text-[#2c3530]">
                        <input
                          type="checkbox"
                          checked={liveAutoIndex}
                          onChange={(e) => setLiveAutoIndex(e.target.checked)}
                          className="h-4 w-4 accent-[#3f5246]"
                        />
                        Enable Live Auto-Index (auto-sync new event photos)
                      </label>
                    )}
                  </div>
                </div>

                {formError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {formError}
                  </p>
                )}

                {formSuccess && (
                  <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                    {formSuccess}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#3f5246] px-5 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#3f5246]/15 transition-transform hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  {submitting
                    ? "Saving..."
                    : editingId
                      ? "Save Gallery Changes"
                      : "Create Client Gallery"}
                </button>
              </form>
            </div>
          </section>

          {/* Active Galleries List */}
          <section className="lg:col-span-7">
            <div className="rounded-3xl border border-[#3f5246]/12 bg-white p-6 shadow-sm sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-semibold text-[#2c3530]">
                  Active Client Galleries ({galleries.length})
                </h2>
              </div>

              {listError && (
                <div className="mt-4 space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
                  <p className="font-semibold">{listError}</p>
                  {listError.toLowerCase().includes("client_galleries") && (
                    <div>
                      <p className="mb-2 text-red-700">
                        Run this SQL once in your Supabase SQL Editor to create the table:
                      </p>
                      <pre className="overflow-x-auto rounded-xl bg-white p-3 font-mono text-[11px] text-[#2c3530]">
                        {SUPABASE_SETUP_SQL}
                      </pre>
                    </div>
                  )}
                </div>
              )}

              {listLoading && galleries.length === 0 ? (
                <div className="py-16 text-center text-sm text-[#5f7367]">
                  Loading client galleries...
                </div>
              ) : galleries.length === 0 && !listError ? (
                <div className="mt-6 rounded-2xl border border-dashed border-[#3f5246]/25 bg-[#faf8f5] px-6 py-14 text-center">
                  <p className="font-display text-base font-semibold text-[#2c3530]">
                    No client galleries yet
                  </p>
                  <p className="mt-1 text-xs text-[#5f7367]">
                    Create your first Google Drive gallery using the form on the left.
                  </p>
                </div>
              ) : (
                <div className="mt-5 space-y-3.5">
                  {galleries.map((item) => {
                    const isCopiedClient = copiedKey === `client:${item.id}`;
                    const isCopiedGuest = copiedKey === `guest:${item.id}`;
                    const isConfirmingDelete = confirmDeleteId === item.id;
                    const formattedDate = formatDisplayDate(item.event_date);
                    const isControlsOpen = expandedControlsId === item.id;
                    const isSavingQuick = savingSettingsId === item.id;
                    const galleryGuests = guests.filter(
                      (g) => g.gallery_id === item.id,
                    );
                    const matchedUnnotifiedCount = galleryGuests.filter((g) => {
                      if (g.matched_photo_ids.length === 0) return false;
                      const needsEmail =
                        g.notify_email && Boolean(g.email) && !g.email_sent_at;
                      const needsWa =
                        g.notify_whatsapp &&
                        Boolean(g.whatsapp_number) &&
                        !g.whatsapp_sent_at;
                      return needsEmail || needsWa;
                    }).length;
                    const isIndexingThis =
                      indexingProgress?.galleryId === item.id;
                    const isGuestsOpen = expandedGuestsGalleryId === item.id;

                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-[#3f5246]/12 bg-[#faf8f5]/70 p-4 transition-colors hover:border-[#3f5246]/30"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                                  item.brand === "cocoon"
                                    ? "bg-[#c5b49b]/40 text-[#2c3530]"
                                    : "bg-[#3f5246] text-white"
                                }`}
                              >
                                {item.brand === "cocoon"
                                  ? "Cocoon by The Crafters"
                                  : "The Photocrafters Weddings"}
                              </span>
                              {item.has_pin ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#3f5246]/20 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#3f5246]">
                                  <Lock className="h-2.5 w-2.5" />
                                  PIN: {item.pin_code}
                                </span>
                              ) : (
                                <span className="rounded-full bg-[#eef2ef] px-2.5 py-0.5 text-[10px] font-semibold text-[#5f7367]">
                                  Open Link
                                </span>
                              )}
                              {item.selection_locked && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                  <Lock className="h-2.5 w-2.5" />
                                  Selection Locked
                                </span>
                              )}
                              {!item.allow_downloads && (
                                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                  Downloads Off
                                </span>
                              )}
                              {formattedDate && (
                                <span className="text-xs text-[#5f7367]">
                                  {formattedDate}
                                </span>
                              )}
                              {item.edited_drive_folder_id && !item.drive_folder_id && (
                                <span className="rounded-full bg-[#3f5246]/12 px-2.5 py-0.5 text-[10px] font-semibold text-[#3f5246]">
                                  Edited Photos Only
                                </span>
                              )}
                              {item.edited_drive_folder_id && item.drive_folder_id && (
                                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                                  Edited + All Photos
                                </span>
                              )}
                              {item.cover_photo_id && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#c5b49b]/70 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#3f5246]">
                                  <ImageIcon className="h-2.5 w-2.5" />
                                  Custom Cover
                                </span>
                              )}
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                  item.ai_engine === "pro"
                                    ? "bg-[#3f5246] text-white"
                                    : item.ai_engine === "free"
                                      ? "bg-[#eef2ef] text-[#3f5246] ring-1 ring-[#3f5246]/25"
                                      : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                <Cpu className="h-2.5 w-2.5" />
                                {item.ai_engine === "pro"
                                  ? "Pro AI (AWS)"
                                  : item.ai_engine === "free"
                                    ? "Free AI (Browser)"
                                    : "AI Off"}
                              </span>
                              {item.face_indexed_at && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                                  <ScanFace className="h-2.5 w-2.5" />
                                  Indexed
                                </span>
                              )}
                              {item.live_auto_index &&
                                item.ai_engine !== "off" && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                                    Live Auto-Index
                                  </span>
                                )}
                              {(selectionCountsByGallery.get(item.id) ?? 0) >
                                0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectionFilterGalleryId(item.id);
                                    document
                                      .getElementById("saved-selections")
                                      ?.scrollIntoView({ behavior: "smooth" });
                                  }}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-rose-200 transition-colors hover:bg-rose-100"
                                >
                                  <Heart className="h-2.5 w-2.5 fill-rose-500 text-rose-500" />
                                  {selectionCountsByGallery.get(item.id)} Selected
                                </button>
                              )}
                            </div>

                            <h3 className="mt-2 font-display text-lg font-semibold text-[#2c3530]">
                              {item.client_name}
                            </h3>

                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5f7367]">
                              <span className="font-mono text-[#3f5246]">
                                /g/{item.slug}
                              </span>
                              {item.drive_folder_id && (
                                <>
                                  <span>•</span>
                                  <span className="truncate font-mono text-[11px]">
                                    Raw: {item.drive_folder_id}
                                  </span>
                                </>
                              )}
                              {item.edited_drive_folder_id && (
                                <>
                                  <span>•</span>
                                  <span className="truncate font-mono text-[11px]">
                                    Edited: {item.edited_drive_folder_id}
                                  </span>
                                </>
                              )}
                              {item.max_selection_limit > 0 && (
                                <>
                                  <span>•</span>
                                  <span>Limit: {item.max_selection_limit}</span>
                                </>
                              )}
                              {item.expiry_date && (
                                <>
                                  <span>•</span>
                                  <span>Expires: {item.expiry_date}</span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex items-center gap-1 rounded-xl border border-[#3f5246]/20 bg-white px-2.5 py-1.5 text-xs">
                              <Cpu className="h-3.5 w-3.5 text-[#5f7367]" />
                              <select
                                aria-label={`AI engine for ${item.client_name}`}
                                value={item.ai_engine}
                                disabled={isSavingQuick || isIndexingThis}
                                onChange={(e) =>
                                  handleQuickSettingsUpdate(item.id, {
                                    ai_engine: normalizeAiEngine(
                                      e.target.value,
                                    ),
                                  })
                                }
                                className="cursor-pointer bg-transparent text-xs font-semibold text-[#3f5246] outline-none"
                              >
                                <option value="off">AI: Off</option>
                                <option value="free">AI: Free (Browser)</option>
                                <option value="pro">AI: Pro (AWS)</option>
                              </select>
                            </div>

                            <button
                              type="button"
                              disabled={qrDownloadingGalleryId === item.id}
                              onClick={() => handleDownloadGuestQr(item)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#3f5246]/25 bg-white px-3 py-2 text-xs font-semibold text-[#3f5246] transition-colors hover:bg-[#eef2ef] disabled:opacity-50"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              {qrDownloadingGalleryId === item.id
                                ? "Generating QR..."
                                : "Download Guest QR"}
                            </button>

                            {item.ai_engine !== "off" && (
                              <>
                                <button
                                  type="button"
                                  disabled={isIndexingThis}
                                  onClick={() => handleIndexFacesAndMatch(item)}
                                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#3f5246] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-55"
                                >
                                  <ScanFace
                                    className={`h-3.5 w-3.5 ${
                                      isIndexingThis ? "animate-pulse" : ""
                                    }`}
                                  />
                                  {isIndexingThis && indexingProgress
                                    ? `${indexingProgress.stage}`
                                    : "Index Faces / Match Guests"}
                                </button>

                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#3f5246]/20 bg-white px-3 py-2 text-xs font-semibold text-[#2c3530]">
                                  <input
                                    type="checkbox"
                                    checked={item.live_auto_index}
                                    disabled={isSavingQuick}
                                    onChange={(e) =>
                                      handleQuickSettingsUpdate(item.id, {
                                        live_auto_index: e.target.checked,
                                      })
                                    }
                                    className="h-3.5 w-3.5 accent-[#3f5246]"
                                  />
                                  Live Auto-Index
                                </label>
                              </>
                            )}

                            <button
                              type="button"
                              disabled={
                                notifyingGalleryId === item.id ||
                                matchedUnnotifiedCount === 0
                              }
                              onClick={() => handleNotifyAllGuests(item)}
                              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                                matchedUnnotifiedCount > 0
                                  ? "cursor-pointer bg-[#506459] text-white hover:bg-[#3f5246]"
                                  : "cursor-not-allowed border border-[#3f5246]/15 bg-white text-[#5f7367]/60"
                              }`}
                            >
                              <Bell className="h-3.5 w-3.5" />
                              {notifyingGalleryId === item.id
                                ? "Sending Alerts..."
                                : `Notify All Matched Guests (${matchedUnnotifiedCount})`}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedGuestsGalleryId(
                                  isGuestsOpen ? null : item.id,
                                )
                              }
                              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                                isGuestsOpen
                                  ? "border-[#3f5246] bg-[#3f5246] text-white"
                                  : "border-[#3f5246]/20 bg-white text-[#3f5246] hover:bg-[#eef2ef]"
                              }`}
                            >
                              <Users className="h-3.5 w-3.5" />
                              Guests ({galleryGuests.length})
                            </button>

                            {(item.face_index_path ||
                              item.face_indexed_at ||
                              item.ai_engine === "pro") && (
                              <button
                                type="button"
                                disabled={deletingIndexGalleryId === item.id}
                                onClick={() => handleDeleteFaceIndex(item)}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                {deletingIndexGalleryId === item.id
                                  ? "Clearing Index..."
                                  : "Delete Face Index"}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleOpenCoverModal(item)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#3f5246]/25 bg-[#eef2ef]/70 px-3 py-2 text-xs font-semibold text-[#3f5246] transition-colors hover:bg-[#eef2ef]"
                            >
                              <ImageIcon className="h-3.5 w-3.5" />
                              Set Cover / Edit Hero
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleCopyShareMessage(item, "client")
                              }
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#3f5246]/20 bg-white px-3 py-2 text-xs font-semibold text-[#3f5246] transition-colors hover:bg-[#eef2ef]"
                            >
                              {isCopiedClient ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  Copied!
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  Copy Client Link
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleCopyShareMessage(item, "guest")
                              }
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#3f5246]/20 bg-white px-3 py-2 text-xs font-semibold text-[#5f7367] transition-colors hover:bg-[#eef2ef] hover:text-[#3f5246]"
                            >
                              {isCopiedGuest ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  Guest Copied!
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  Copy Guest View Link
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={isSavingQuick}
                              onClick={() =>
                                handleQuickSettingsUpdate(item.id, {
                                  selection_locked: !item.selection_locked,
                                })
                              }
                              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
                                item.selection_locked
                                  ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                  : "border-[#3f5246]/20 bg-white text-[#2c3530] hover:bg-[#eef2ef]"
                              }`}
                            >
                              {item.selection_locked ? (
                                <>
                                  <Unlock className="h-3.5 w-3.5" />
                                  Unlock Selection
                                </>
                              ) : (
                                <>
                                  <Lock className="h-3.5 w-3.5" />
                                  Lock Selection
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedControlsId(
                                  isControlsOpen ? null : item.id,
                                )
                              }
                              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                                isControlsOpen
                                  ? "border-[#3f5246] bg-[#3f5246] text-white"
                                  : "border-[#3f5246]/20 bg-white text-[#3f5246] hover:bg-[#eef2ef]"
                              }`}
                            >
                              <SlidersHorizontal className="h-3.5 w-3.5" />
                              Controls
                            </button>

                            <a
                              href={`/g/${item.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3f5246] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Preview
                            </a>

                            <button
                              type="button"
                              onClick={() => handleEditStart(item)}
                              title="Edit gallery details"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#3f5246]/20 bg-white px-2.5 py-2 text-xs font-semibold text-[#2c3530]/80 transition-colors hover:bg-[#eef2ef]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>

                            {isConfirmingDelete ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingId === item.id}
                                  onClick={() => handleDelete(item.id)}
                                  className="cursor-pointer rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                                >
                                  {deletingId === item.id
                                    ? "Deleting..."
                                    : "Confirm"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="cursor-pointer rounded-xl border border-black/15 bg-white px-2.5 py-2 text-xs font-semibold text-[#2c3530]/70"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                title="Delete gallery"
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-red-200 bg-white px-2.5 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {aiInlineWarnings[item.id] && (
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                            <span>{aiInlineWarnings[item.id]}</span>
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickSettingsUpdate(item.id, {
                                  ai_engine: "free",
                                })
                              }
                              className="cursor-pointer rounded-lg bg-[#3f5246] px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90"
                            >
                              Switch to Free AI (Browser)
                            </button>
                          </div>
                        )}

                        {/* Inline Quick Gallery Controls */}
                        {isControlsOpen && (
                          <div className="mt-4 space-y-3 rounded-2xl border border-[#3f5246]/12 bg-white p-4">
                            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#5f7367]">
                              <span>Gallery Settings &amp; Controls</span>
                              {isSavingQuick && (
                                <span className="text-[#3f5246]">Saving...</span>
                              )}
                            </div>

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4">
                              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#3f5246]/12 bg-[#faf8f5] px-3 py-2 text-xs font-medium text-[#2c3530]">
                                <input
                                  type="checkbox"
                                  checked={item.allow_downloads}
                                  disabled={isSavingQuick}
                                  onChange={(e) =>
                                    handleQuickSettingsUpdate(item.id, {
                                      allow_downloads: e.target.checked,
                                    })
                                  }
                                  className="h-4 w-4 accent-[#3f5246]"
                                />
                                Allow Downloads
                              </label>

                              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#3f5246]/12 bg-[#faf8f5] px-3 py-2 text-xs font-medium text-[#2c3530]">
                                <input
                                  type="checkbox"
                                  checked={item.watermark_downloads}
                                  disabled={isSavingQuick}
                                  onChange={(e) =>
                                    handleQuickSettingsUpdate(item.id, {
                                      watermark_downloads: e.target.checked,
                                    })
                                  }
                                  className="h-4 w-4 accent-[#3f5246]"
                                />
                                Watermark Downloads
                              </label>

                              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#3f5246]/12 bg-[#faf8f5] px-3 py-2 text-xs font-medium text-[#2c3530]">
                                <input
                                  type="checkbox"
                                  checked={item.watermark_overlay}
                                  disabled={isSavingQuick}
                                  onChange={(e) =>
                                    handleQuickSettingsUpdate(item.id, {
                                      watermark_overlay: e.target.checked,
                                    })
                                  }
                                  className="h-4 w-4 accent-[#3f5246]"
                                />
                                Watermark Overlay
                              </label>

                              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#3f5246]/12 bg-[#faf8f5] px-3 py-2 text-xs font-medium text-[#2c3530]">
                                <input
                                  type="checkbox"
                                  checked={item.selection_locked}
                                  disabled={isSavingQuick}
                                  onChange={(e) =>
                                    handleQuickSettingsUpdate(item.id, {
                                      selection_locked: e.target.checked,
                                    })
                                  }
                                  className="h-4 w-4 accent-[#3f5246]"
                                />
                                Selection Locked
                              </label>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                              <div>
                                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5f7367]">
                                  Default Sort Order
                                </label>
                                <select
                                  value={item.sort_order}
                                  disabled={isSavingQuick}
                                  onChange={(e) =>
                                    handleQuickSettingsUpdate(item.id, {
                                      sort_order: normalizeSortOrder(
                                        e.target.value,
                                      ),
                                    })
                                  }
                                  className="mt-1 w-full rounded-xl border border-[#3f5246]/20 bg-[#faf8f5] px-2.5 py-2 text-xs font-medium text-[#2c3530] outline-none"
                                >
                                  <option value="name_asc">Name A–Z</option>
                                  <option value="name_desc">Name Z–A</option>
                                  <option value="newest">Newest First</option>
                                  <option value="oldest">Oldest First</option>
                                </select>
                              </div>

                              <div>
                                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5f7367]">
                                  Max Limit (0 = Unlim)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  defaultValue={item.max_selection_limit}
                                  onBlur={(e) => {
                                    const nextVal = Math.max(
                                      0,
                                      Number.parseInt(
                                        e.target.value || "0",
                                        10,
                                      ) || 0,
                                    );
                                    if (nextVal !== item.max_selection_limit) {
                                      handleQuickSettingsUpdate(item.id, {
                                        max_selection_limit: nextVal,
                                      });
                                    }
                                  }}
                                  className="mt-1 w-full rounded-xl border border-[#3f5246]/20 bg-[#faf8f5] px-2.5 py-2 text-xs text-[#2c3530] outline-none"
                                />
                              </div>

                              <div>
                                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5f7367]">
                                  Selection Deadline
                                </label>
                                <input
                                  type="date"
                                  value={item.selection_deadline ?? ""}
                                  disabled={isSavingQuick}
                                  onChange={(e) =>
                                    handleQuickSettingsUpdate(item.id, {
                                      selection_deadline: e.target.value || null,
                                    })
                                  }
                                  className="mt-1 w-full rounded-xl border border-[#3f5246]/20 bg-[#faf8f5] px-2.5 py-2 text-xs text-[#2c3530] outline-none"
                                />
                              </div>

                              <div>
                                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#5f7367]">
                                  Gallery Expiry Date
                                </label>
                                <input
                                  type="date"
                                  value={item.expiry_date ?? ""}
                                  disabled={isSavingQuick}
                                  onChange={(e) =>
                                    handleQuickSettingsUpdate(item.id, {
                                      expiry_date: e.target.value || null,
                                    })
                                  }
                                  className="mt-1 w-full rounded-xl border border-[#3f5246]/20 bg-[#faf8f5] px-2.5 py-2 text-xs text-[#2c3530] outline-none"
                                />
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Compact Guest Registrations & Match Status Table */}
                        {isGuestsOpen && (
                          <div className="mt-4 rounded-2xl border border-[#3f5246]/12 bg-white p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5f7367]">
                                Registered Guests ({galleryGuests.length})
                              </div>
                              <a
                                href={`/gallery/${item.slug}/register`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3f5246] underline underline-offset-2"
                              >
                                Open Registration Page ↗
                              </a>
                            </div>

                            {galleryGuests.length === 0 ? (
                              <p className="mt-3 text-xs italic text-[#5f7367]">
                                No guests registered yet. Download the Guest QR
                                for guests to scan at the venue.
                              </p>
                            ) : (
                              <div className="mt-3 overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                  <thead>
                                    <tr className="border-b border-[#3f5246]/10 text-[10px] uppercase tracking-wider text-[#5f7367]">
                                      <th className="py-2 pr-3 font-semibold">
                                        Guest
                                      </th>
                                      <th className="py-2 pr-3 font-semibold">
                                        Matches
                                      </th>
                                      <th className="py-2 pr-3 font-semibold">
                                        Email
                                      </th>
                                      <th className="py-2 pr-3 font-semibold">
                                        WhatsApp
                                      </th>
                                      <th className="py-2 text-right font-semibold">
                                        Actions
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#3f5246]/8">
                                    {galleryGuests.map((guest) => (
                                      <tr key={guest.id}>
                                        <td className="py-2.5 pr-3">
                                          <div className="font-semibold text-[#2c3530]">
                                            {guest.full_name}
                                          </div>
                                          <div className="text-[11px] text-[#5f7367]">
                                            {guest.email ||
                                              guest.whatsapp_number ||
                                              "No contact info"}
                                          </div>
                                        </td>
                                        <td className="py-2.5 pr-3">
                                          <span
                                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                              guest.matched_photo_ids.length > 0
                                                ? "bg-[#eef2ef] text-[#3f5246]"
                                                : "bg-slate-100 text-slate-600"
                                            }`}
                                          >
                                            Matched:{" "}
                                            {guest.matched_photo_ids.length}{" "}
                                            photos
                                          </span>
                                        </td>
                                        <td className="py-2.5 pr-3">
                                          {guest.email_sent_at ? (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                              <Mail className="h-2.5 w-2.5" />
                                              Email Sent
                                            </span>
                                          ) : guest.notify_email &&
                                            guest.email ? (
                                            <span className="text-[10px] text-[#5f7367]">
                                              Pending
                                            </span>
                                          ) : (
                                            <span className="text-[10px] text-slate-400">
                                              Off
                                            </span>
                                          )}
                                        </td>
                                        <td className="py-2.5 pr-3">
                                          {guest.whatsapp_sent_at ? (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                              <MessageCircle className="h-2.5 w-2.5" />
                                              WhatsApp Sent
                                            </span>
                                          ) : guest.notify_whatsapp &&
                                            guest.whatsapp_number ? (
                                            <span className="text-[10px] text-[#5f7367]">
                                              Pending
                                            </span>
                                          ) : (
                                            <span className="text-[10px] text-slate-400">
                                              Off
                                            </span>
                                          )}
                                        </td>
                                        <td className="py-2.5 text-right">
                                          <div className="inline-flex items-center gap-1.5">
                                            <a
                                              href={`/gallery/${item.slug}?guest=${guest.id}`}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="rounded-lg border border-[#3f5246]/20 bg-[#faf8f5] px-2 py-1 text-[11px] font-semibold text-[#3f5246] hover:bg-[#eef2ef]"
                                            >
                                              Open
                                            </a>
                                            <button
                                              type="button"
                                              disabled={
                                                deletingGuestId === guest.id
                                              }
                                              onClick={() =>
                                                handleDeleteGuest(guest.id)
                                              }
                                              aria-label={`Remove ${guest.full_name}`}
                                              className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50"
                                            >
                                              <Trash2 className="h-3 w-3" />
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Saved Client Selections Section */}
        <section
          id="saved-selections"
          className="scroll-mt-20 rounded-3xl border border-[#3f5246]/12 bg-white p-6 shadow-sm sm:p-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Heart className="h-5 w-5 fill-rose-500 text-rose-500" />
                <h2 className="font-display text-xl font-semibold text-[#2c3530]">
                  Saved Client Selections ({filteredSelections.length})
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#5f7367]">
                Client shortlists submitted via WhatsApp, ready to copy or download as untouched full-resolution Google Drive originals.
              </p>
            </div>

            {selectionFilterGalleryId && (
              <button
                type="button"
                onClick={() => setSelectionFilterGalleryId(null)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#3f5246]/25 bg-[#eef2ef] px-3.5 py-1.5 text-xs font-semibold text-[#3f5246]"
              >
                <X className="h-3.5 w-3.5" />
                Show All Selections
              </button>
            )}
          </div>

          {selectionsError && (
            <div className="mt-4 space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
              <p className="font-semibold">{selectionsError}</p>
              {selectionsError.toLowerCase().includes("gallery_selections") && (
                <div>
                  <p className="mb-2 text-red-700">
                    Run this SQL once in your Supabase SQL Editor to create the selections table:
                  </p>
                  <pre className="overflow-x-auto rounded-xl bg-white p-3 font-mono text-[11px] text-[#2c3530]">
                    {SUPABASE_SELECTIONS_SQL}
                  </pre>
                </div>
              )}
            </div>
          )}

          {downloadError && (
            <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
              {downloadError}
            </p>
          )}

          {filteredSelections.length === 0 && !selectionsError ? (
            <div className="mt-5 rounded-2xl border border-dashed border-[#3f5246]/20 bg-[#faf8f5] px-6 py-12 text-center">
              <p className="font-display text-base font-semibold text-[#2c3530]">
                No client selections saved yet
              </p>
              <p className="mt-1 text-xs text-[#5f7367]">
                When a client clicks &ldquo;Send Selection to Studio WhatsApp&rdquo; in their gallery, their selected files appear here automatically.
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {filteredSelections.map((sel) => {
                const grouped = groupFilesByFolder(sel.selected_files);
                const isZippingThis = zipProgress?.selectionId === sel.id;
                const isCopiedSel = copiedSelectionId === sel.id;
                const isConfirmDeleteSel = confirmDeleteSelectionId === sel.id;

                return (
                  <div
                    key={sel.id}
                    className="rounded-2xl border border-[#3f5246]/12 bg-[#faf8f5]/75 p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                              sel.brand === "cocoon"
                                ? "bg-[#c5b49b]/40 text-[#2c3530]"
                                : "bg-[#3f5246] text-white"
                            }`}
                          >
                            {sel.brand === "cocoon" ? "Cocoon" : "Weddings"}
                          </span>
                          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#3f5246] ring-1 ring-[#3f5246]/15">
                            {sel.selected_files.length} unique photo
                            {sel.selected_files.length === 1 ? "" : "s"}
                          </span>
                          {sel.submissionCount > 1 && (
                            <span className="rounded-full bg-[#eef2ef] px-2.5 py-0.5 text-[10px] font-semibold text-[#5f7367]">
                              {sel.submissionCount} submissions merged
                            </span>
                          )}
                          <span className="text-xs text-[#5f7367]">
                            Latest: {formatDateTime(sel.latestCreatedAt)}
                          </span>
                        </div>

                        <h3 className="mt-2 font-display text-lg font-semibold text-[#2c3530]">
                          {sel.client_name}
                        </h3>
                        {sel.gallery_slug && (
                          <div className="text-xs font-mono text-[#5f7367]">
                            /g/{sel.gallery_slug}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopySelectionFilenames(sel)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#3f5246]/20 bg-white px-3 py-2 text-xs font-semibold text-[#3f5246] transition-colors hover:bg-[#eef2ef]"
                        >
                          {isCopiedSel ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              Copied!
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
                          disabled={
                            zipProgress !== null ||
                            sel.selected_files.length === 0
                          }
                          onClick={() => handleDownloadSelectionZip(sel)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#3f5246] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-65"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {isZippingThis && zipProgress
                            ? `Zipping ${zipProgress.done}/${zipProgress.total}...`
                            : "Download Originals (ZIP)"}
                        </button>

                        {isConfirmDeleteSel ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingSelectionId === sel.id}
                              onClick={() =>
                                handleDeleteSelectionGroup(
                                  sel.id,
                                  sel.selectionIds,
                                )
                              }
                              className="cursor-pointer rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                            >
                              {deletingSelectionId === sel.id
                                ? "Deleting..."
                                : "Confirm"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSelectionId(null)}
                              className="cursor-pointer rounded-xl border border-black/15 bg-white px-2.5 py-2 text-xs font-semibold text-[#2c3530]/70"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSelectionId(sel.id)}
                            title="Delete saved selection"
                            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-red-200 bg-white px-2.5 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Client Note Callout */}
                    {sel.client_notes.length > 0 && (
                      <div className="mt-3 rounded-2xl border border-[#c5b49b]/50 bg-white px-4 py-3 text-xs text-[#2c3530]">
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#5f7367]">
                          <MessageSquare className="h-3 w-3 text-[#3f5246]" />
                          Client Note for Studio
                        </div>
                        <div className="mt-1 space-y-1 leading-relaxed text-[#2c3530]/85">
                          {sel.client_notes.map((note, idx) => (
                            <p key={idx}>{note}</p>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Grouped Filenames with Cover Badges, Per-Photo Notes & Single Original Download Icons */}
                    <div className="mt-4 space-y-3 border-t border-[#3f5246]/10 pt-3.5">
                      {grouped.map(([folder, files]) => (
                        <div key={folder}>
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5f7367]">
                            <FolderOpen className="h-3.5 w-3.5" />
                            <span>
                              {folder} ({files.length})
                            </span>
                          </div>
                          <div className="mt-2 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                            {files.map((file) => {
                              const fileKey = `${sel.id}:${file.id}`;
                              const isDownloadingOne =
                                downloadingFileKey === fileKey;
                              const isCoverChoice =
                                sel.cover_photo_ids.includes(file.id);
                              const fileNote = sel.photo_notes[file.id];

                              return (
                                <div
                                  key={fileKey}
                                  className={`rounded-xl border px-3 py-2 text-xs ${
                                    isCoverChoice
                                      ? "border-amber-300 bg-amber-50/60"
                                      : "border-[#3f5246]/12 bg-white"
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex min-w-0 items-center gap-1.5">
                                      <span className="truncate font-mono text-[11px] font-medium text-[#2c3530]">
                                        {file.name}
                                      </span>
                                      {isCoverChoice && (
                                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-200/80 px-1.5 py-0.5 text-[9px] font-semibold text-amber-900">
                                          <Star className="h-2.5 w-2.5 fill-amber-600 text-amber-600" />
                                          Cover/Frame
                                        </span>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      disabled={isDownloadingOne}
                                      onClick={() =>
                                        handleDownloadSingleOriginal(
                                          sel.id,
                                          file,
                                        )
                                      }
                                      title={`Download original ${file.name}`}
                                      aria-label={`Download original ${file.name}`}
                                      className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-lg text-[#3f5246] transition-colors hover:bg-[#eef2ef] disabled:cursor-wait disabled:opacity-50"
                                    >
                                      {isDownloadingOne ? (
                                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Download className="h-3.5 w-3.5" />
                                      )}
                                    </button>
                                  </div>
                                  {fileNote && (
                                    <p className="mt-1 rounded-lg bg-[#faf8f5] px-2 py-1 text-[11px] text-[#5f7367]">
                                      Note: {fileNote}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Set Cover / Edit Hero Modal */}
      {coverModalGallery && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Choose cover photo for ${coverModalGallery.client_name}`}
          onClick={() => setCoverModalGallery(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-[#faf8f5] text-[#2c3530] shadow-2xl"
          >
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3f5246]/12 bg-white px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold sm:text-xl">
                  Choose Hero Cover — {coverModalGallery.client_name}
                </h2>
                <p className="text-xs text-[#5f7367]">
                  Click any photo below to set it as the full-bleed hero banner &amp; WhatsApp preview thumbnail.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {coverModalGallery.cover_photo_id && (
                  <button
                    type="button"
                    disabled={coverSavingId !== null}
                    onClick={() => handleSaveCoverPhoto(null)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#3f5246]/25 bg-[#faf8f5] px-3 py-2 text-xs font-semibold text-[#3f5246] transition-colors hover:bg-[#eef2ef] disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset to First Photo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCoverModalGallery(null)}
                  aria-label="Close cover selector"
                  className="grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-[#3f5246]/15 bg-white text-[#2c3530] hover:bg-[#eef2ef]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Category Filter & Status Banner */}
            {(coverModalCategories.length > 0 ||
              coverSavedMessage ||
              coverModalError) && (
              <div className="space-y-2.5 border-b border-[#3f5246]/10 bg-white/80 px-5 py-3 sm:px-6">
                {coverModalCategories.length > 0 && (
                  <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => setCoverModalCategoryId("all")}
                      className={`shrink-0 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold ${
                        coverModalCategoryId === "all"
                          ? "bg-[#3f5246] text-white"
                          : "border border-[#3f5246]/15 bg-white text-[#2c3530]/80"
                      }`}
                    >
                      All ({coverModalPhotos.length})
                    </button>
                    {coverModalCategories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCoverModalCategoryId(cat.id)}
                        className={`shrink-0 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold ${
                          coverModalCategoryId === cat.id
                            ? "bg-[#3f5246] text-white"
                            : "border border-[#3f5246]/15 bg-white text-[#2c3530]/80"
                        }`}
                      >
                        {cat.name} ({cat.count})
                      </button>
                    ))}
                  </div>
                )}

                {coverSavedMessage && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
                    <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{coverSavedMessage}</span>
                  </div>
                )}

                {coverModalError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
                    {coverModalError}
                  </div>
                )}
              </div>
            )}

            {/* Focal Point Picker + Thumbnail Grid (=s400) */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              {(() => {
                const activePhoto =
                  (coverModalGallery.cover_photo_id
                    ? coverModalPhotos.find(
                        (p) => p.id === coverModalGallery.cover_photo_id,
                      )
                    : undefined) ?? coverModalPhotos[0];
                const previewUrl = activePhoto
                  ? activePhoto.gridUrl
                  : coverModalGallery.cover_photo_id
                    ? `https://lh3.googleusercontent.com/d/${coverModalGallery.cover_photo_id}=s1200`
                    : null;
                const previewFallbackUrl = activePhoto
                  ? activePhoto.fallbackGridUrl
                  : coverModalGallery.cover_photo_id
                    ? `https://drive.google.com/thumbnail?id=${coverModalGallery.cover_photo_id}&sz=w1200`
                    : null;
                if (!previewUrl || !previewFallbackUrl || coverModalLoading) {
                  return null;
                }
                const focalCoords = parseFocalPointCoords(draftFocalPoint);

                return (
                  <div className="mb-6 rounded-2xl border border-[#3f5246]/15 bg-white p-4 shadow-xs sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Crosshair className="h-4 w-4 text-[#3f5246]" />
                        <h3 className="font-display text-sm font-semibold text-[#2c3530] sm:text-base">
                          Hero Focal Point Picker
                        </h3>
                        <span className="rounded-full bg-[#eef2ef] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#3f5246]">
                          {draftFocalPoint}
                        </span>
                        {savingFocalPoint && (
                          <span className="text-[11px] font-medium text-[#5f7367]">
                            Saving...
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={
                            savingFocalPoint ||
                            draftFocalPoint === DEFAULT_COVER_FOCAL_POINT
                          }
                          onClick={() =>
                            handleSaveFocalPoint(DEFAULT_COVER_FOCAL_POINT)
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#3f5246]/25 bg-[#faf8f5] px-3 py-1.5 text-xs font-semibold text-[#3f5246] transition-colors hover:bg-[#eef2ef] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reset to Center (50% 50%)
                        </button>
                      </div>
                    </div>

                    <p className="mt-1 text-xs text-[#5f7367]">
                      Click or tap anywhere on the cover photo (e.g. on faces) to keep the subject framed cleanly on both desktop and mobile.
                    </p>

                    <div className="mt-4 grid gap-5 lg:grid-cols-12 lg:items-center">
                      {/* Clickable Image with Crosshair */}
                      <div className="flex justify-center rounded-2xl bg-[#faf8f5] p-3 lg:col-span-7">
                        <div
                          role="button"
                          tabIndex={0}
                          aria-label="Set cover focal point"
                          onClick={handleFocalPointClick}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              void handleSaveFocalPoint(DEFAULT_COVER_FOCAL_POINT);
                            }
                          }}
                          className="relative inline-block cursor-crosshair overflow-hidden rounded-xl border border-[#3f5246]/20 bg-[#eef2ef] shadow-sm"
                        >
                          <img
                            src={previewUrl}
                            alt="Hero focal point preview"
                            referrerPolicy="no-referrer"
                            draggable={false}
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (img.src !== previewFallbackUrl) {
                                img.src = previewFallbackUrl;
                              }
                            }}
                            className="block max-h-[240px] w-auto max-w-full select-none"
                          />
                          <div
                            style={{
                              left: `${focalCoords.x}%`,
                              top: `${focalCoords.y}%`,
                            }}
                            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-150"
                          >
                            <div className="absolute left-1/2 top-1/2 h-9 w-px -translate-x-1/2 -translate-y-1/2 bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.75)]" />
                            <div className="absolute left-1/2 top-1/2 h-px w-9 -translate-x-1/2 -translate-y-1/2 bg-white/90 shadow-[0_0_2px_rgba(0,0,0,0.75)]" />
                            <div className="relative flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#3f5246]/35 shadow-[0_0_0_1.5px_rgba(44,53,48,0.65)]">
                              <span className="h-2 w-2 rounded-full bg-white" />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Live Desktop & Mobile Crop Previews */}
                      <div className="space-y-3 lg:col-span-5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5f7367]">
                          Live Hero Crop Preview
                        </div>
                        <div className="flex items-end gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="mb-1 text-[10px] font-medium text-[#5f7367]">
                              Desktop Wide
                            </div>
                            <div className="relative aspect-[16/8] w-full overflow-hidden rounded-xl border border-[#3f5246]/15 bg-[#2c3530]">
                              <img
                                src={previewUrl}
                                alt=""
                                aria-hidden="true"
                                referrerPolicy="no-referrer"
                                style={{ objectPosition: draftFocalPoint }}
                                onError={(e) => {
                                  const img = e.currentTarget;
                                  if (img.src !== previewFallbackUrl) {
                                    img.src = previewFallbackUrl;
                                  }
                                }}
                                className="h-full w-full object-cover transition-[object-position] duration-150"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                              <div className="absolute inset-x-2.5 bottom-2 truncate font-display text-[11px] font-semibold text-white">
                                {coverModalGallery.client_name}
                              </div>
                            </div>
                          </div>

                          <div className="w-20 shrink-0 sm:w-24">
                            <div className="mb-1 text-[10px] font-medium text-[#5f7367]">
                              Mobile
                            </div>
                            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-[#3f5246]/15 bg-[#2c3530]">
                              <img
                                src={previewUrl}
                                alt=""
                                aria-hidden="true"
                                referrerPolicy="no-referrer"
                                style={{ objectPosition: draftFocalPoint }}
                                onError={(e) => {
                                  const img = e.currentTarget;
                                  if (img.src !== previewFallbackUrl) {
                                    img.src = previewFallbackUrl;
                                  }
                                }}
                                className="h-full w-full object-cover transition-[object-position] duration-150"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                              <div className="absolute inset-x-1.5 bottom-1.5 truncate font-display text-[9px] font-semibold text-white">
                                {coverModalGallery.client_name}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {coverModalLoading ? (
                <div className="flex flex-col items-center justify-center py-20 text-sm text-[#5f7367]">
                  <RefreshCw className="mb-3 h-6 w-6 animate-spin text-[#3f5246]" />
                  Loading photos from Google Drive...
                </div>
              ) : coverModalPhotos.length === 0 && !coverModalError ? (
                <div className="rounded-2xl border border-dashed border-[#3f5246]/25 bg-white p-12 text-center text-sm text-[#5f7367]">
                  No images found in this Google Drive folder.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {coverModalPhotos
                    .filter(
                      (p) =>
                        coverModalCategoryId === "all" ||
                        p.categoryId === coverModalCategoryId,
                    )
                    .map((photo, idx) => {
                      const activeCoverId =
                        coverModalGallery.cover_photo_id ??
                        coverModalPhotos[0]?.id;
                      const isSelected = photo.id === activeCoverId;
                      const isSaving = coverSavingId === photo.id;
                      const isDefaultFirst =
                        !coverModalGallery.cover_photo_id && idx === 0;

                      return (
                        <button
                          key={photo.id}
                          type="button"
                          disabled={coverSavingId !== null}
                          onClick={() => handleSaveCoverPhoto(photo.id)}
                          className={`group relative cursor-pointer overflow-hidden rounded-2xl border text-left transition-all ${
                            isSelected
                              ? "border-[#3f5246] ring-3 ring-[#3f5246] shadow-lg"
                              : "border-[#3f5246]/12 hover:border-[#3f5246]/50 hover:shadow-md"
                          } disabled:cursor-wait`}
                        >
                          <div className="aspect-[4/3] w-full overflow-hidden bg-[#eef2ef]">
                            <img
                              src={photo.thumb400Url}
                              alt={photo.name}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                const img = e.currentTarget;
                                if (img.src !== photo.fallbackThumb400Url) {
                                  img.src = photo.fallbackThumb400Url;
                                }
                              }}
                              className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                            />
                          </div>

                          <div className="bg-white px-2.5 py-2">
                            <div className="truncate text-[11px] font-semibold text-[#2c3530]">
                              {photo.name}
                            </div>
                            <div className="text-[10px] text-[#5f7367]">
                              {photo.category}
                            </div>
                          </div>

                          {isSelected && (
                            <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-[#3f5246] px-2.5 py-1 text-[10px] font-semibold text-white shadow-md">
                              <Check className="h-3 w-3" />
                              {isDefaultFirst ? "Default Hero" : "Selected Cover"}
                            </span>
                          )}

                          {isSaving && (
                            <div className="absolute inset-0 grid place-items-center bg-black/35 text-xs font-semibold text-white backdrop-blur-[1px]">
                              Saving...
                            </div>
                          )}
                        </button>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
