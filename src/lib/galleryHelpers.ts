export type GalleryBrand = "weddings" | "cocoon";

export type GalleryAiEngine = "off" | "free" | "pro";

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
  ai_engine: GalleryAiEngine;
  live_auto_index: boolean;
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
  face_index_path?: string | null;
  face_indexed_at?: string | null;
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
  face_index_path: string | null;
  face_indexed_at: string | null;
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
  face_index_path: string | null;
  face_indexed_at: string | null;
}

export interface PublicGuestMatchInfo {
  id: string;
  full_name: string;
  matched_photo_ids: string[];
}

export interface NormalizedFaceBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PublicDetectedPerson {
  id: string;
  photoIds: string[];
  avatarPhotoId: string;
  avatarUrl: string;
  fallbackAvatarUrl: string;
  avatarBox: NormalizedFaceBox | null;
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
      guestMatch?: PublicGuestMatchInfo | null;
      detectedPeople?: PublicDetectedPerson[];
    };

export interface FaceIndexFileData {
  version: 1;
  galleryId: string;
  engine: GalleryAiEngine;
  updatedAt: string;
  /** Map of Google Drive photoId -> array of 128-dim face descriptors */
  photos: Record<string, number[][]>;
  /** Optional parallel map of normalized [0..1] face bounding boxes per photoId */
  boxes?: Record<string, NormalizedFaceBox[]>;
}

export interface GuestRegistrationRecord {
  id: string;
  created_at: string;
  gallery_id: string;
  full_name: string;
  email: string | null;
  whatsapp_number: string | null;
  notify_email: boolean;
  notify_whatsapp: boolean;
  face_embedding: number[] | null;
  matched_photo_ids: string[];
  email_sent_at: string | null;
  whatsapp_sent_at: string | null;
}

export interface AdminGuestRegistrationItem {
  id: string;
  created_at: string;
  gallery_id: string;
  full_name: string;
  email: string | null;
  whatsapp_number: string | null;
  notify_email: boolean;
  notify_whatsapp: boolean;
  face_embedding: number[] | null;
  matched_photo_ids: string[];
  email_sent_at: string | null;
  whatsapp_sent_at: string | null;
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

export function normalizeAiEngine(value: unknown): GalleryAiEngine {
  if (value === "free" || value === "pro") {
    return value;
  }
  return "off";
}

export function roundEmbedding(vec: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < vec.length; i++) {
    out.push(Math.round(Number(vec[i]) * 100000) / 100000);
  }
  return out;
}

export function euclideanDistance(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return Infinity;
  let sum = 0;
  for (let i = 0; i < len; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

export const FACE_MATCH_THRESHOLD = 0.48;

export function findMatchingPhotoIds(
  guestEmbedding: number[],
  photoEmbeddings: Record<string, number[][]>,
  threshold = FACE_MATCH_THRESHOLD,
): string[] {
  if (!Array.isArray(guestEmbedding) || guestEmbedding.length === 0) {
    return [];
  }
  const matches: { id: string; dist: number }[] = [];
  for (const [photoId, descriptors] of Object.entries(photoEmbeddings)) {
    if (!Array.isArray(descriptors) || descriptors.length === 0) continue;
    let bestDist = Infinity;
    for (const desc of descriptors) {
      if (!Array.isArray(desc) || desc.length === 0) continue;
      const dist = euclideanDistance(guestEmbedding, desc);
      if (dist < bestDist) bestDist = dist;
    }
    if (bestDist <= threshold) {
      matches.push({ id: photoId, dist: bestDist });
    }
  }
  matches.sort((a, b) => a.dist - b.dist);
  return matches.map((m) => m.id);
}

export function clusterDetectedPeople(
  indexData: FaceIndexFileData | null,
  validPhotoIds: Set<string>,
  threshold = FACE_MATCH_THRESHOLD,
  maxPeople = 24,
): PublicDetectedPerson[] {
  if (!indexData || !indexData.photos) return [];

  interface Cluster {
    representative: number[];
    photoSet: Set<string>;
    avatarPhotoId: string;
    avatarBox: NormalizedFaceBox | null;
    avatarArea: number;
  }

  const clusters: Cluster[] = [];

  for (const [photoId, descriptors] of Object.entries(indexData.photos)) {
    if (!validPhotoIds.has(photoId) || !Array.isArray(descriptors)) continue;
    const photoBoxes = indexData.boxes?.[photoId];

    for (let i = 0; i < descriptors.length; i++) {
      const desc = descriptors[i];
      if (!Array.isArray(desc) || desc.length < 64) continue;
      const box = photoBoxes?.[i] ?? null;
      const boxArea = box ? box.width * box.height : 0;

      // Ignore tiny background specks when box dimensions are known
      if (box && box.width < 0.025 && box.height < 0.025) continue;

      let bestCluster: Cluster | null = null;
      let bestDist = Infinity;
      for (const c of clusters) {
        const d = euclideanDistance(desc, c.representative);
        if (d <= threshold && d < bestDist) {
          bestDist = d;
          bestCluster = c;
        }
      }

      if (bestCluster) {
        bestCluster.photoSet.add(photoId);
        if (boxArea > bestCluster.avatarArea) {
          bestCluster.avatarPhotoId = photoId;
          bestCluster.avatarBox = box;
          bestCluster.avatarArea = boxArea;
        }
      } else {
        clusters.push({
          representative: desc,
          photoSet: new Set([photoId]),
          avatarPhotoId: photoId,
          avatarBox: box,
          avatarArea: boxArea,
        });
      }
    }
  }

  clusters.sort((a, b) => {
    if (b.photoSet.size !== a.photoSet.size) {
      return b.photoSet.size - a.photoSet.size;
    }
    return b.avatarArea - a.avatarArea;
  });

  return clusters.slice(0, maxPeople).map((c, idx) => ({
    id: `person-${idx + 1}`,
    photoIds: Array.from(c.photoSet),
    avatarPhotoId: c.avatarPhotoId,
    avatarUrl: `https://lh3.googleusercontent.com/d/${c.avatarPhotoId}=s400`,
    fallbackAvatarUrl: `https://drive.google.com/thumbnail?id=${c.avatarPhotoId}&sz=w400`,
    avatarBox: c.avatarBox,
  }));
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
