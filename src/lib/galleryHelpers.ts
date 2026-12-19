export type GalleryBrand = "weddings" | "cocoon";

export type GallerySortOrder =
  | "name_asc"
  | "name_desc"
  | "newest"
  | "oldest";

export type DownloadQuality = "original" | "web";

export interface GallerySettingsFields {
  selection_locked: boolean;
  max_selection_limit: number;
  allow_downloads: boolean;
  sort_order: GallerySortOrder;
  selection_deadline: string | null;
  expiry_date: string | null;
  watermark_overlay: boolean;
  watermark_downloads: boolean;
}

export interface ClientGalleryRecord extends GallerySettingsFields {
  id: string;
  created_at: string;
  client_name: string;
  slug: string;
  drive_folder_id: string | null;
  edited_drive_folder_id: string | null;
  brand: GalleryBrand;
  pin_code: string | null;
  event_date: string | null;
  cover_photo_id: string | null;
  cover_focal_point?: string | null;
}

export interface AdminGallerySummary extends GallerySettingsFields {
  id: string;
  created_at: string;
  client_name: string;
  slug: string;
  drive_folder_id: string | null;
  edited_drive_folder_id: string | null;
  brand: GalleryBrand;
  has_pin: boolean;
  pin_code: string | null;
  event_date: string | null;
  cover_photo_id: string | null;
  cover_focal_point: string;
}

export interface DriveGalleryPhoto {
  id: string;
  name: string;
  category: string;
  categoryId: string;
  thumb400Url: string;
  fallbackThumb400Url: string;
  gridUrl: string;
  slideshowUrl: string;
  lightboxUrl: string;
  fallbackGridUrl: string;
  fallbackSlideshowUrl: string;
  fallbackLightboxUrl: string;
  downloadUrl: string;
  createdTime?: string;
  width?: number;
  height?: number;
}

export interface DriveGalleryCategory {
  id: string;
  name: string;
  count: number;
}

export interface PublicGalleryMeta extends GallerySettingsFields {
  gallery_id: string;
  client_name: string;
  slug: string;
  brand: GalleryBrand;
  event_date: string | null;
  cover_photo_id: string | null;
  cover_focal_point: string;
  og_image_url: string;
  og_image_width?: number;
  og_image_height?: number;
  has_all_photos: boolean;
  has_edited_photos: boolean;
}

export interface LockedSelectionSnapshot {
  selectedIds: string[];
  coverPhotoIds: string[];
  photoNotes: Record<string, string>;
  clientNote: string | null;
}

export type PublicGalleryResponse =
  | { status: "not_found" }
  | { status: "expired"; meta: PublicGalleryMeta }
  | { status: "error"; message: string; meta?: PublicGalleryMeta }
  | { status: "pin_required"; invalidPin?: boolean; meta: PublicGalleryMeta }
  | {
      status: "ok";
      meta: PublicGalleryMeta;
      categories: DriveGalleryCategory[];
      photos: DriveGalleryPhoto[];
      editedCategories: DriveGalleryCategory[];
      editedPhotos: DriveGalleryPhoto[];
      lockedSelection?: LockedSelectionSnapshot | null;
    };

export interface SelectedGalleryFile {
  id: string;
  name: string;
  folder: string;
}

export interface GallerySelectionRecord {
  id: string;
  created_at: string;
  gallery_id: string;
  client_name: string;
  selected_files: SelectedGalleryFile[];
  client_note: string | null;
  cover_photo_ids: string[];
  photo_notes: Record<string, string>;
}

export interface AdminGallerySelectionSummary extends GallerySelectionRecord {
  gallery_slug: string | null;
  brand: GalleryBrand;
}

export function extractDriveFolderId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";

  const folderMatch = trimmed.match(/\/folders\/([A-Za-z0-9_-]+)/);
  if (folderMatch?.[1]) {
    return folderMatch[1];
  }

  try {
    const parsed = new URL(trimmed);
    const idParam = parsed.searchParams.get("id");
    if (idParam && /^[A-Za-z0-9_-]{10,}$/.test(idParam)) {
      return idParam;
    }
  } catch {
    // Plain folder ID string rather than URL
  }

  if (/^[A-Za-z0-9_-]{10,}$/.test(trimmed)) {
    return trimmed;
  }

  return "";
}

export function normalizeSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function normalizeSortOrder(value: unknown): GallerySortOrder {
  if (
    value === "name_asc" ||
    value === "name_desc" ||
    value === "newest" ||
    value === "oldest"
  ) {
    return value;
  }
  return "name_asc";
}

export const DEFAULT_COVER_FOCAL_POINT = "50% 50%";

export function normalizeFocalPoint(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_COVER_FOCAL_POINT;
  const match = value
    .trim()
    .match(/^(\d{1,3}(?:\.\d+)?)%\s+(\d{1,3}(?:\.\d+)?)%$/);
  if (!match) return DEFAULT_COVER_FOCAL_POINT;
  const x = Math.max(0, Math.min(100, Math.round(Number(match[1]))));
  const y = Math.max(0, Math.min(100, Math.round(Number(match[2]))));
  return `${x}% ${y}%`;
}

export function parseFocalPointCoords(value: unknown): {
  x: number;
  y: number;
} {
  const normalized = normalizeFocalPoint(value);
  const match = normalized.match(/^(\d+)%\s+(\d+)%$/);
  return {
    x: match ? Number(match[1]) : 50,
    y: match ? Number(match[2]) : 50,
  };
}

/**
 * Sanitizes a gallery title or folder name for safe ZIP filenames and folder paths.
 */
export function sanitizeFileSystemName(
  value: string,
  fallback = "Client Gallery",
): string {
  const cleaned = value
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .trim();
  return cleaned || fallback;
}
