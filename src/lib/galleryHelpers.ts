export type GalleryBrand = "weddings" | "cocoon";

export interface ClientGalleryRecord {
  id: string;
  created_at: string;
  client_name: string;
  slug: string;
  drive_folder_id: string;
  brand: GalleryBrand;
  pin_code: string | null;
  event_date: string | null;
  cover_photo_id: string | null;
}

export interface AdminGallerySummary {
  id: string;
  created_at: string;
  client_name: string;
  slug: string;
  drive_folder_id: string;
  brand: GalleryBrand;
  has_pin: boolean;
  pin_code: string | null;
  event_date: string | null;
  cover_photo_id: string | null;
}

export interface DriveGalleryPhoto {
  id: string;
  name: string;
  category: string;
  categoryId: string;
  thumb400Url: string;
  fallbackThumb400Url: string;
  gridUrl: string;
  lightboxUrl: string;
  fallbackGridUrl: string;
  fallbackLightboxUrl: string;
  downloadUrl: string;
  width?: number;
  height?: number;
}

export interface DriveGalleryCategory {
  id: string;
  name: string;
  count: number;
}

export interface PublicGalleryMeta {
  gallery_id: string;
  client_name: string;
  slug: string;
  brand: GalleryBrand;
  event_date: string | null;
  cover_photo_id: string | null;
  og_image_url: string;
  og_image_width?: number;
  og_image_height?: number;
}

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
}

export interface AdminGallerySelectionSummary extends GallerySelectionRecord {
  gallery_slug: string | null;
  brand: GalleryBrand;
}

export type PublicGalleryResponse =
  | { status: "not_found" }
  | { status: "error"; message: string; meta?: PublicGalleryMeta }
  | { status: "pin_required"; invalidPin?: boolean; meta: PublicGalleryMeta }
  | {
      status: "ok";
      meta: PublicGalleryMeta;
      categories: DriveGalleryCategory[];
      photos: DriveGalleryPhoto[];
    };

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
