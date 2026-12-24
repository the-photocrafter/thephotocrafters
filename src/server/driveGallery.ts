import { createClient } from "@supabase/supabase-js";
import {
  clusterDetectedPeople,
  extractDriveFolderId,
  FACE_MATCH_THRESHOLD,
  findMatchingPhotoIds,
  normalizeAiEngine,
  normalizeFocalPoint,
  normalizeSlug,
  normalizeSortOrder,
  type AdminGallerySelectionSummary,
  type AdminGallerySummary,
  type AdminGuestRegistrationItem,
  type ClientGalleryRecord,
  type DriveGalleryCategory,
  type DriveGalleryPhoto,
  type DownloadQuality,
  type FaceIndexFileData,
  type GalleryAiEngine,
  type GalleryBrand,
  type GallerySelectionRecord,
  type GallerySettingsFields,
  type GallerySortOrder,
  type GuestRegistrationRecord,
  type LockedSelectionSnapshot,
  type NormalizedFaceBox,
  type PublicGalleryMeta,
  type PublicGalleryResponse,
  type PublicGuestMatchInfo,
  type SelectedGalleryFile,
} from "@/lib/galleryHelpers";
import { deleteAwsRekognitionCollection } from "@/server/awsRekognition";

/**
 * Expected Supabase tables SQL:
 *
 * create table if not exists public.client_galleries (
 *   id uuid primary key default gen_random_uuid(),
 *   created_at timestamptz not null default now(),
 *   client_name text not null,
 *   slug text not null unique,
 *   drive_folder_id text,
 *   edited_drive_folder_id text,
 *   brand text not null default 'weddings' check (brand in ('weddings', 'cocoon')),
 *   pin_code text,
 *   event_date text,
 *   cover_photo_id text,
 *   cover_focal_point text not null default '50% 50%',
 *   selection_locked boolean not null default false,
 *   max_selection_limit integer not null default 0,
 *   allow_downloads boolean not null default true,
 *   sort_order text not null default 'name_asc',
 *   selection_deadline text,
 *   expiry_date text,
 *   watermark_overlay boolean not null default false,
 *   watermark_downloads boolean not null default true,
 *   ai_engine text not null default 'off' check (ai_engine in ('off', 'free', 'pro')),
 *   face_index_path text,
 *   face_indexed_at timestamptz,
 *   live_auto_index boolean not null default false
 * );
 * alter table public.client_galleries
 *   alter column drive_folder_id drop not null,
 *   add column if not exists edited_drive_folder_id text,
 *   add column if not exists cover_photo_id text,
 *   add column if not exists cover_focal_point text not null default '50% 50%',
 *   add column if not exists selection_locked boolean not null default false,
 *   add column if not exists max_selection_limit integer not null default 0,
 *   add column if not exists allow_downloads boolean not null default true,
 *   add column if not exists sort_order text not null default 'name_asc',
 *   add column if not exists selection_deadline text,
 *   add column if not exists expiry_date text,
 *   add column if not exists watermark_overlay boolean not null default false,
 *   add column if not exists watermark_downloads boolean not null default true,
 *   add column if not exists ai_engine text not null default 'off' check (ai_engine in ('off', 'free', 'pro')),
 *   add column if not exists face_index_path text,
 *   add column if not exists face_indexed_at timestamptz,
 *   add column if not exists live_auto_index boolean not null default false;
 * alter table public.client_galleries enable row level security;
 *
 * create table if not exists public.guest_registrations (
 *   id uuid primary key default gen_random_uuid(),
 *   created_at timestamptz not null default now(),
 *   gallery_id uuid not null references public.client_galleries(id) on delete cascade,
 *   full_name text not null,
 *   email text,
 *   whatsapp_number text,
 *   notify_email boolean not null default true,
 *   notify_whatsapp boolean not null default true,
 *   face_embedding jsonb,
 *   matched_photo_ids jsonb not null default '[]'::jsonb,
 *   email_sent_at timestamptz,
 *   whatsapp_sent_at timestamptz
 * );
 * alter table public.guest_registrations enable row level security;
 *
 * insert into storage.buckets (id, name, public)
 * values ('face-indexes', 'face-indexes', false)
 * on conflict (id) do nothing;
 *
 * create table if not exists public.gallery_selections (
 *   id uuid primary key default gen_random_uuid(),
 *   created_at timestamptz not null default now(),
 *   gallery_id uuid not null references public.client_galleries(id) on delete cascade,
 *   client_name text not null,
 *   selected_files jsonb not null default '[]'::jsonb,
 *   client_note text,
 *   cover_photo_ids jsonb not null default '[]'::jsonb,
 *   photo_notes jsonb not null default '{}'::jsonb
 * );
 * alter table public.gallery_selections
 *   add column if not exists client_note text,
 *   add column if not exists cover_photo_ids jsonb not null default '[]'::jsonb,
 *   add column if not exists photo_notes jsonb not null default '{}'::jsonb;
 * alter table public.gallery_selections enable row level security;
 */

interface RawDriveFile {
  id: string;
  name: string;
  mimeType: string;
  thumbnailLink?: string;
  webContentLink?: string;
  createdTime?: string;
  modifiedTime?: string;
  imageMediaMetadata?: {
    width?: number;
    height?: number;
    rotation?: number;
    time?: string;
  };
}

interface RawDriveListResponse {
  nextPageToken?: string;
  files?: RawDriveFile[];
  error?: {
    code?: number;
    message?: string;
  };
}

const DRIVE_FOLDER_MIME = "application/vnd.google-apps.folder";

function getServerEnv(name: string): string | undefined {
  if (typeof process !== "undefined" && process.env && process.env[name]) {
    return process.env[name];
  }
  return undefined;
}

const FACE_INDEX_BUCKET = "face-indexes";

function getSupabaseServerConfig() {
  const url =
    getServerEnv("SUPABASE_URL") ??
    getServerEnv("VITE_SUPABASE_URL") ??
    getServerEnv("NEXT_PUBLIC_SUPABASE_URL");
  const serviceRoleKey = getServerEnv("SUPABASE_SERVICE_ROLE_KEY");

  if (!url) {
    throw new Error(
      "Missing SUPABASE_URL (or VITE_SUPABASE_URL) environment variable on the server.",
    );
  }
  if (!serviceRoleKey) {
    throw new Error(
      "Missing SUPABASE_SERVICE_ROLE_KEY environment variable on the server.",
    );
  }
  return { url, serviceRoleKey };
}

function getSupabaseAdminClient() {
  const { url, serviceRoleKey } = getSupabaseServerConfig();
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function ensureFaceIndexesBucket(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
) {
  const { data: buckets } = await supabase.storage.listBuckets();
  const exists = Array.isArray(buckets)
    ? buckets.some((b) => b.id === FACE_INDEX_BUCKET || b.name === FACE_INDEX_BUCKET)
    : false;
  if (!exists) {
    await supabase.storage.createBucket(FACE_INDEX_BUCKET, { public: false });
  }
}

async function loadFaceIndexFromStorage(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
  path: string,
): Promise<FaceIndexFileData | null> {
  try {
    const { data, error } = await supabase.storage
      .from(FACE_INDEX_BUCKET)
      .download(path);
    if (error || !data) return null;
    const text = await data.text();
    const parsed = JSON.parse(text) as FaceIndexFileData;
    if (parsed && typeof parsed.photos === "object" && parsed.photos) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function assertAdminPassword(password: string) {
  const expected = getServerEnv("GALLERY_ADMIN_PASSWORD");
  if (!expected) {
    throw new Error(
      "Missing GALLERY_ADMIN_PASSWORD environment variable on the server.",
    );
  }
  if (!password || password !== expected) {
    throw new Error("Invalid admin password.");
  }
}

function naturalNameCompare(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name, undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

function extractGallerySettings(
  row: Partial<ClientGalleryRecord>,
): GallerySettingsFields {
  return {
    selection_locked: Boolean(row.selection_locked),
    max_selection_limit:
      typeof row.max_selection_limit === "number" && row.max_selection_limit > 0
        ? Math.floor(row.max_selection_limit)
        : 0,
    allow_downloads: row.allow_downloads !== false,
    sort_order: normalizeSortOrder(row.sort_order),
    selection_deadline: row.selection_deadline?.trim() || null,
    expiry_date: row.expiry_date?.trim() || null,
    watermark_overlay: Boolean(row.watermark_overlay),
    watermark_downloads: row.watermark_downloads !== false,
    ai_engine: normalizeAiEngine(row.ai_engine),
    live_auto_index: Boolean(row.live_auto_index),
  };
}

function isDateExpired(expiryDate: string | null): boolean {
  if (!expiryDate) return false;
  const trimmed = expiryDate.trim();
  if (!trimmed) return false;

  // Compare YYYY-MM-DD cleanly against today's date in IST (+05:30)
  const istNow = new Date(Date.now() + 330 * 60 * 1000);
  const todayIso = istNow.toISOString().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return todayIso > trimmed;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return false;
  return todayIso > parsed.toISOString().slice(0, 10);
}

function normalizeExifOrDriveTime(file: RawDriveFile): string | undefined {
  const exif = file.imageMediaMetadata?.time;
  if (exif) {
    // Google Drive EXIF time often arrives as "YYYY:MM:DD HH:MM:SS"
    const normalized = exif.replace(
      /^(\d{4}):(\d{2}):(\d{2}) /,
      "$1-$2-$3T",
    );
    if (!Number.isNaN(Date.parse(normalized))) {
      return normalized;
    }
  }
  return file.createdTime ?? file.modifiedTime;
}

function buildDrivePhoto(
  file: RawDriveFile,
  category: string,
  categoryId: string,
): DriveGalleryPhoto {
  const baseThumb = file.thumbnailLink
    ? file.thumbnailLink.replace(/=s\d+.*$/, "")
    : `https://lh3.googleusercontent.com/d/${file.id}`;

  const rawWidth = file.imageMediaMetadata?.width;
  const rawHeight = file.imageMediaMetadata?.height;
  const rotation = file.imageMediaMetadata?.rotation ?? 0;
  const swapDimensions =
    rotation === 1 || rotation === 3 || rotation === 90 || rotation === 270;

  return {
    id: file.id,
    name: file.name,
    category,
    categoryId,
    thumb400Url: `${baseThumb}=s400`,
    fallbackThumb400Url: `https://drive.google.com/thumbnail?id=${file.id}&sz=w400`,
    gridUrl: `${baseThumb}=s1200`,
    slideshowUrl: `${baseThumb}=s1600`,
    lightboxUrl: `${baseThumb}=s2400`,
    fallbackGridUrl: `https://drive.google.com/thumbnail?id=${file.id}&sz=w1200`,
    fallbackSlideshowUrl: `https://drive.google.com/thumbnail?id=${file.id}&sz=w1600`,
    fallbackLightboxUrl: `https://drive.google.com/thumbnail?id=${file.id}&sz=w2400`,
    downloadUrl:
      file.webContentLink ??
      `https://drive.google.com/uc?export=download&id=${file.id}`,
    createdTime: normalizeExifOrDriveTime(file),
    width: swapDimensions ? rawHeight : rawWidth,
    height: swapDimensions ? rawWidth : rawHeight,
  };
}

async function listDriveFolderFiles(
  folderId: string,
  apiKey: string,
): Promise<RawDriveFile[]> {
  const cleanId = folderId.replace(/[^A-Za-z0-9_-]/g, "");
  if (!cleanId) {
    throw new Error("Invalid Google Drive folder ID.");
  }

  const allFiles: RawDriveFile[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      q: `'${cleanId}' in parents and trashed = false`,
      fields:
        "nextPageToken,files(id,name,mimeType,thumbnailLink,webContentLink,createdTime,modifiedTime,imageMediaMetadata)",
      pageSize: "1000",
      orderBy: "folder,name",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
      key: apiKey,
    });
    if (pageToken) {
      params.set("pageToken", pageToken);
    }

    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    );
    const json = (await res.json()) as RawDriveListResponse;

    if (!res.ok || json.error) {
      const msg =
        json.error?.message ?? `Google Drive API returned status ${res.status}.`;
      throw new Error(
        `${msg} Make sure the folder is shared as "Anyone with the link can view".`,
      );
    }

    if (Array.isArray(json.files)) {
      allFiles.push(...json.files);
    }
    pageToken = json.nextPageToken;
  } while (pageToken);

  return allFiles;
}

export async function syncDriveGalleryFolder(driveFolderInput: string): Promise<{
  categories: DriveGalleryCategory[];
  photos: DriveGalleryPhoto[];
}> {
  const apiKey = getServerEnv("GOOGLE_DRIVE_API_KEY");
  if (!apiKey) {
    throw new Error(
      "Missing GOOGLE_DRIVE_API_KEY environment variable on the server.",
    );
  }

  const rootFolderId = extractDriveFolderId(driveFolderInput);
  if (!rootFolderId) {
    throw new Error("Invalid Google Drive folder URL or ID.");
  }

  const rootItems = await listDriveFolderFiles(rootFolderId, apiKey);

  const subFolders = rootItems
    .filter((item) => item.mimeType === DRIVE_FOLDER_MIME)
    .sort(naturalNameCompare);

  const rootImages = rootItems
    .filter((item) => item.mimeType?.startsWith("image/"))
    .sort(naturalNameCompare);

  const subFolderResults = await Promise.all(
    subFolders.map(async (folder) => {
      const files = await listDriveFolderFiles(folder.id, apiKey);
      const images = files
        .filter((f) => f.mimeType?.startsWith("image/"))
        .sort(naturalNameCompare);
      return { folder, images };
    }),
  );

  const photos: DriveGalleryPhoto[] = [];
  const categories: DriveGalleryCategory[] = [];

  if (rootImages.length > 0) {
    const rootCategoryName = subFolders.length > 0 ? "Highlights" : "Gallery";
    const rootCategoryId = "root";
    rootImages.forEach((img) => {
      photos.push(buildDrivePhoto(img, rootCategoryName, rootCategoryId));
    });
    if (subFolders.length > 0) {
      categories.push({
        id: rootCategoryId,
        name: rootCategoryName,
        count: rootImages.length,
      });
    }
  }

  for (const { folder, images } of subFolderResults) {
    if (images.length === 0) continue;
    images.forEach((img) => {
      photos.push(buildDrivePhoto(img, folder.name, folder.id));
    });
    categories.push({
      id: folder.id,
      name: folder.name,
      count: images.length,
    });
  }

  return { categories, photos };
}

async function getFirstDriveCoverPhoto(
  driveFolderInput: string,
): Promise<{ id: string; width?: number; height?: number } | null> {
  const apiKey = getServerEnv("GOOGLE_DRIVE_API_KEY");
  if (!apiKey) return null;
  const rootFolderId = extractDriveFolderId(driveFolderInput);
  if (!rootFolderId) return null;

  try {
    const rootItems = await listDriveFolderFiles(rootFolderId, apiKey);
    const rootImages = rootItems
      .filter((item) => item.mimeType?.startsWith("image/"))
      .sort(naturalNameCompare);
    if (rootImages[0]) {
      const first = buildDrivePhoto(rootImages[0], "Gallery", "root");
      return { id: first.id, width: first.width, height: first.height };
    }
    const subFolders = rootItems
      .filter((item) => item.mimeType === DRIVE_FOLDER_MIME)
      .sort(naturalNameCompare);
    for (const folder of subFolders) {
      const files = await listDriveFolderFiles(folder.id, apiKey);
      const images = files
        .filter((f) => f.mimeType?.startsWith("image/"))
        .sort(naturalNameCompare);
      if (images[0]) {
        const first = buildDrivePhoto(images[0], folder.name, folder.id);
        return { id: first.id, width: first.width, height: first.height };
      }
    }
  } catch {
    return null;
  }
  return null;
}

function getScaledS1200Dimensions(width?: number, height?: number) {
  if (!width || !height || width <= 0 || height <= 0) {
    return { og_image_width: undefined, og_image_height: undefined };
  }
  const longest = Math.max(width, height);
  const scale = 1200 / longest;
  return {
    og_image_width: Math.round(width * scale),
    og_image_height: Math.round(height * scale),
  };
}

function getDefaultBrandOgImage(brand: GalleryBrand): string {
  return brand === "cocoon"
    ? "https://www.photocrafters.in/og-cocoon.jpg"
    : "https://www.photocrafters.in/og-weddings.jpg";
}

function buildPublicMeta(
  row: ClientGalleryRecord,
  ogImageUrl: string,
  dims?: { og_image_width?: number; og_image_height?: number },
): PublicGalleryMeta {
  const settings = extractGallerySettings(row);
  return {
    gallery_id: row.id,
    client_name: row.client_name,
    slug: row.slug,
    brand: row.brand === "cocoon" ? "cocoon" : "weddings",
    event_date: row.event_date,
    cover_photo_id: row.cover_photo_id?.trim() || null,
    cover_focal_point: normalizeFocalPoint(row.cover_focal_point),
    og_image_url: ogImageUrl,
    has_all_photos: Boolean(row.drive_folder_id?.trim()),
    has_edited_photos: Boolean(row.edited_drive_folder_id?.trim()),
    face_index_path: row.face_index_path?.trim() || null,
    face_indexed_at: row.face_indexed_at ?? null,
    ...dims,
    ...settings,
  };
}

function buildLockedSelectionSnapshot(
  rows: GallerySelectionRecord[],
): LockedSelectionSnapshot | null {
  if (rows.length === 0) return null;
  const selectedIds = new Set<string>();
  const coverIds = new Set<string>();
  const photoNotes: Record<string, string> = {};
  let latestClientNote: string | null = null;

  for (const sel of rows) {
    if (Array.isArray(sel.selected_files)) {
      for (const file of sel.selected_files) {
        if (file?.id) selectedIds.add(file.id);
      }
    }
    if (Array.isArray(sel.cover_photo_ids)) {
      for (const cid of sel.cover_photo_ids) {
        if (cid) coverIds.add(cid);
      }
    }
    if (sel.photo_notes && typeof sel.photo_notes === "object") {
      for (const [fid, noteText] of Object.entries(sel.photo_notes)) {
        if (!photoNotes[fid] && typeof noteText === "string" && noteText.trim()) {
          photoNotes[fid] = noteText.trim();
        }
      }
    }
    if (!latestClientNote && sel.client_note?.trim()) {
      latestClientNote = sel.client_note.trim();
    }
  }

  return {
    selectedIds: Array.from(selectedIds),
    coverPhotoIds: Array.from(coverIds),
    photoNotes,
    clientNote: latestClientNote,
  };
}

export async function getPublicGalleryServer(data: {
  slug: string;
  pin?: string;
  guestId?: string;
}): Promise<PublicGalleryResponse> {
  const slug = normalizeSlug(data.slug);
  if (!slug) {
    return { status: "not_found" };
  }

  let row: ClientGalleryRecord | null = null;
  try {
    const supabase = getSupabaseAdminClient();
    const { data: found, error } = await supabase
      .from("client_galleries")
      .select("*")
      .eq("slug", slug)
      .maybeSingle<ClientGalleryRecord>();

    if (error) {
      return { status: "error", message: error.message };
    }
    row = found;
  } catch (err) {
    return {
      status: "error",
      message:
        err instanceof Error ? err.message : "Failed to load gallery record.",
    };
  }

  if (!row) {
    return { status: "not_found" };
  }

  const brand: GalleryBrand = row.brand === "cocoon" ? "cocoon" : "weddings";
  const customCoverId = row.cover_photo_id?.trim() || null;
  const rawFolderId = row.drive_folder_id?.trim() || null;
  const editedFolderId = row.edited_drive_folder_id?.trim() || null;
  const primaryCoverFolder = editedFolderId || rawFolderId || "";

  if (isDateExpired(row.expiry_date)) {
    const ogImageUrl = customCoverId
      ? `https://lh3.googleusercontent.com/d/${customCoverId}=s1200`
      : getDefaultBrandOgImage(brand);
    return {
      status: "expired",
      meta: buildPublicMeta(row, ogImageUrl),
    };
  }

  const expectedPin = row.pin_code?.trim();
  if (expectedPin && (!data.pin || data.pin.trim() !== expectedPin)) {
    let coverIdForOg = customCoverId;
    let coverDims: { id: string; width?: number; height?: number } | null =
      null;
    if (!coverIdForOg && primaryCoverFolder) {
      coverDims = await getFirstDriveCoverPhoto(primaryCoverFolder);
      coverIdForOg = coverDims?.id ?? null;
    }
    const ogImageUrl = coverIdForOg
      ? `https://lh3.googleusercontent.com/d/${coverIdForOg}=s1200`
      : getDefaultBrandOgImage(brand);

    return {
      status: "pin_required",
      invalidPin: Boolean(data.pin && data.pin.trim() !== expectedPin),
      meta: buildPublicMeta(
        row,
        ogImageUrl,
        getScaledS1200Dimensions(coverDims?.width, coverDims?.height),
      ),
    };
  }

  try {
    const emptyFolder = { categories: [], photos: [] };
    const supabase = getSupabaseAdminClient();
    const shouldFetchLockedSelection =
      Boolean(row.selection_locked) && Boolean(rawFolderId);
    const cleanGuestId = data.guestId?.trim() || "";
    const aiEngine = normalizeAiEngine(row.ai_engine);
    const faceIndexPath =
      aiEngine !== "off" ? row.face_index_path?.trim() || null : null;

    const [
      allResult,
      editedResult,
      selectionRowsRes,
      guestRowRes,
      faceIndexData,
    ] = await Promise.all([
      rawFolderId
        ? syncDriveGalleryFolder(rawFolderId)
        : Promise.resolve(emptyFolder),
      editedFolderId
        ? syncDriveGalleryFolder(editedFolderId)
        : Promise.resolve(emptyFolder),
      shouldFetchLockedSelection
        ? supabase
            .from("gallery_selections")
            .select("*")
            .eq("gallery_id", row.id)
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: null, error: null }),
      cleanGuestId
        ? supabase
            .from("guest_registrations")
            .select("id, full_name, matched_photo_ids")
            .eq("id", cleanGuestId)
            .eq("gallery_id", row.id)
            .maybeSingle<{
              id: string;
              full_name: string;
              matched_photo_ids: string[] | null;
            }>()
        : Promise.resolve({ data: null, error: null }),
      faceIndexPath
        ? loadFaceIndexFromStorage(supabase, faceIndexPath)
        : Promise.resolve(null),
    ]);

    const isEditedOnly = Boolean(editedFolderId && !rawFolderId);
    const visiblePhotoPool = isEditedOnly
      ? editedResult.photos
      : [...editedResult.photos, ...allResult.photos];
    const validPhotoIds = new Set(visiblePhotoPool.map((p) => p.id));
    const detectedPeople = clusterDetectedPeople(
      faceIndexData,
      validPhotoIds,
      FACE_MATCH_THRESHOLD,
    );

    const combinedForCover = [...editedResult.photos, ...allResult.photos];
    const chosenHero = customCoverId
      ? combinedForCover.find((p) => p.id === customCoverId) ??
        editedResult.photos[0] ??
        allResult.photos[0]
      : editedResult.photos[0] ?? allResult.photos[0];
    const heroPhotoId = customCoverId ?? chosenHero?.id ?? null;
    const ogImageUrl = heroPhotoId
      ? `https://lh3.googleusercontent.com/d/${heroPhotoId}=s1200`
      : getDefaultBrandOgImage(brand);

    const lockedSelection =
      shouldFetchLockedSelection &&
      Array.isArray(selectionRowsRes.data) &&
      selectionRowsRes.data.length > 0
        ? buildLockedSelectionSnapshot(
            selectionRowsRes.data as GallerySelectionRecord[],
          )
        : null;

    const guestMatch: PublicGuestMatchInfo | null =
      guestRowRes.data && guestRowRes.data.id
        ? {
            id: guestRowRes.data.id,
            full_name: guestRowRes.data.full_name,
            matched_photo_ids: Array.isArray(guestRowRes.data.matched_photo_ids)
              ? guestRowRes.data.matched_photo_ids.filter(
                  (id): id is string => typeof id === "string",
                )
              : [],
          }
        : null;

    return {
      status: "ok",
      meta: buildPublicMeta(
        row,
        ogImageUrl,
        getScaledS1200Dimensions(chosenHero?.width, chosenHero?.height),
      ),
      categories: allResult.categories,
      photos: allResult.photos,
      editedCategories: editedResult.categories,
      editedPhotos: editedResult.photos,
      lockedSelection,
      guestMatch,
      detectedPeople,
    };
  } catch (err) {
    const fallbackOg = customCoverId
      ? `https://lh3.googleusercontent.com/d/${customCoverId}=s1200`
      : getDefaultBrandOgImage(brand);
    return {
      status: "error",
      meta: buildPublicMeta(row, fallbackOg),
      message:
        err instanceof Error
          ? err.message
          : "Unable to sync photos from Google Drive right now.",
    };
  }
}

export async function downloadPublicGalleryPhotoServer(data: {
  slug: string;
  pin?: string;
  fileId: string;
  fileName?: string;
  quality?: DownloadQuality;
  fastUrl?: string;
}): Promise<Response> {
  const slug = normalizeSlug(data.slug);
  if (!slug) {
    return new Response("Gallery not found.", {
      status: 404,
      headers: { "Content-Type": "text/plain" },
    });
  }

  const supabase = getSupabaseAdminClient();
  const { data: row, error } = await supabase
    .from("client_galleries")
    .select("*")
    .eq("slug", slug)
    .maybeSingle<ClientGalleryRecord>();

  if (error || !row) {
    return new Response("Gallery not found.", {
      status: 404,
      headers: { "Content-Type": "text/plain" },
    });
  }

  if (isDateExpired(row.expiry_date)) {
    return new Response("This gallery link has expired.", {
      status: 403,
      headers: { "Content-Type": "text/plain" },
    });
  }

  if (row.allow_downloads === false) {
    return new Response("Downloads are disabled for this gallery.", {
      status: 403,
      headers: { "Content-Type": "text/plain" },
    });
  }

  const expectedPin = row.pin_code?.trim();
  if (expectedPin && data.pin?.trim() !== expectedPin) {
    return new Response("Valid gallery PIN required.", {
      status: 403,
      headers: { "Content-Type": "text/plain" },
    });
  }

  const apiKey = getServerEnv("GOOGLE_DRIVE_API_KEY");
  if (!apiKey) {
    return new Response("Missing GOOGLE_DRIVE_API_KEY on server.", {
      status: 500,
      headers: { "Content-Type": "text/plain" },
    });
  }

  const cleanFileId = data.fileId.replace(/[^A-Za-z0-9_-]/g, "");
  if (!cleanFileId) {
    return new Response("Invalid file ID.", {
      status: 400,
      headers: { "Content-Type": "text/plain" },
    });
  }

  // Only fetch =s2048 when Web / Social (Fast) is requested; Full Quality (Original) always fetches alt=media
  let upstream: Response | null = null;
  if (data.quality === "web") {
    const candidateFastUrls = [
      data.fastUrl &&
      /^https:\/\/(lh3\.googleusercontent\.com|drive\.google\.com)\//.test(
        data.fastUrl,
      )
        ? data.fastUrl
        : null,
      `https://lh3.googleusercontent.com/d/${cleanFileId}=s2048`,
      `https://drive.google.com/thumbnail?id=${cleanFileId}&sz=w2048`,
    ].filter((u): u is string => Boolean(u));

    for (const candidateUrl of candidateFastUrls) {
      try {
        const fastRes = await fetch(candidateUrl);
        if (
          fastRes.ok &&
          fastRes.body &&
          (fastRes.headers.get("content-type") ?? "").startsWith("image/")
        ) {
          upstream = fastRes;
          break;
        }
      } catch {
        // Fall through to next URL / alt=media
      }
    }
  }

  if (!upstream) {
    const mediaUrl = `https://www.googleapis.com/drive/v3/files/${cleanFileId}?alt=media&supportsAllDrives=true&key=${encodeURIComponent(apiKey)}`;
    upstream = await fetch(mediaUrl);
  }

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => "");
    return new Response(
      errText || `Failed to download Drive image (${upstream.status}).`,
      {
        status: upstream.status >= 400 ? upstream.status : 502,
        headers: { "Content-Type": "text/plain" },
      },
    );
  }

  const safeName = (data.fileName || `${cleanFileId}.jpg`).replace(
    /["\r\n]/g,
    "",
  );
  const headers = new Headers();
  headers.set(
    "Content-Type",
    upstream.headers.get("content-type") ?? "image/jpeg",
  );
  headers.set("Content-Disposition", `attachment; filename="${safeName}"`);
  headers.set("Cache-Control", "private, max-age=300");

  return new Response(upstream.body, { status: 200, headers });
}

export function verifyAdminPasswordServer(password: string): {
  ok: boolean;
  error?: string;
} {
  try {
    assertAdminPassword(password);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unauthorized.",
    };
  }
}

function mapRowToAdminSummary(row: ClientGalleryRecord): AdminGallerySummary {
  return {
    id: row.id,
    created_at: row.created_at,
    client_name: row.client_name,
    slug: row.slug,
    drive_folder_id: row.drive_folder_id?.trim() || null,
    edited_drive_folder_id: row.edited_drive_folder_id?.trim() || null,
    brand: row.brand === "cocoon" ? "cocoon" : "weddings",
    has_pin: Boolean(row.pin_code?.trim()),
    pin_code: row.pin_code,
    event_date: row.event_date,
    cover_photo_id: row.cover_photo_id ?? null,
    cover_focal_point: normalizeFocalPoint(row.cover_focal_point),
    face_index_path: row.face_index_path?.trim() || null,
    face_indexed_at: row.face_indexed_at ?? null,
    ...extractGallerySettings(row),
  };
}

function resolveDriveFolderLinks(
  driveFolderInput?: string,
  editedDriveFolderInput?: string,
): { driveFolderId: string | null; editedDriveFolderId: string | null } {
  const rawInput = driveFolderInput?.trim() ?? "";
  const editedInput = editedDriveFolderInput?.trim() ?? "";

  const driveFolderId = rawInput ? extractDriveFolderId(rawInput) : null;
  const editedDriveFolderId = editedInput
    ? extractDriveFolderId(editedInput)
    : null;

  if (rawInput && !driveFolderId) {
    throw new Error(
      "Please paste a valid Google Drive folder URL or ID for All Photos / Raw Gallery.",
    );
  }
  if (editedInput && !editedDriveFolderId) {
    throw new Error(
      "Please paste a valid Google Drive folder URL or ID for Edited Photos.",
    );
  }
  if (!driveFolderId && !editedDriveFolderId) {
    throw new Error(
      "Please provide at least one Google Drive folder link (All Photos or Edited Photos).",
    );
  }

  return { driveFolderId, editedDriveFolderId };
}

export async function listAdminGalleriesServer(
  password: string,
): Promise<AdminGallerySummary[]> {
  assertAdminPassword(password);
  const supabase = getSupabaseAdminClient();
  const { data: rows, error } = await supabase
    .from("client_galleries")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return ((rows ?? []) as ClientGalleryRecord[]).map(mapRowToAdminSummary);
}

export async function createAdminGalleryServer(data: {
  password: string;
  clientName: string;
  slug: string;
  driveFolderInput: string;
  editedDriveFolderInput?: string;
  brand: GalleryBrand;
  pinCode?: string;
  eventDate?: string;
  selectionLocked?: boolean;
  maxSelectionLimit?: number;
  allowDownloads?: boolean;
  sortOrder?: GallerySortOrder;
  selectionDeadline?: string;
  expiryDate?: string;
  watermarkOverlay?: boolean;
  watermarkDownloads?: boolean;
  aiEngine?: GalleryAiEngine;
  liveAutoIndex?: boolean;
}): Promise<AdminGallerySummary> {
  assertAdminPassword(data.password);

  const clientName = data.clientName.trim();
  const slug = normalizeSlug(data.slug);
  if (!clientName) throw new Error("Client name is required.");
  if (!slug) throw new Error("Custom URL slug is required.");

  const { driveFolderId, editedDriveFolderId } = resolveDriveFolderLinks(
    data.driveFolderInput,
    data.editedDriveFolderInput,
  );

  const cleanPin = data.pinCode ? data.pinCode.trim() : null;
  if (cleanPin && !/^\d{4}$/.test(cleanPin)) {
    throw new Error("Client PIN must be exactly 4 digits (or left blank).");
  }

  const supabase = getSupabaseAdminClient();
  const { data: inserted, error } = await supabase
    .from("client_galleries")
    .insert({
      client_name: clientName,
      slug,
      drive_folder_id: driveFolderId,
      edited_drive_folder_id: editedDriveFolderId,
      brand: data.brand === "cocoon" ? "cocoon" : "weddings",
      pin_code: cleanPin || null,
      event_date: data.eventDate?.trim() || null,
      selection_locked: Boolean(data.selectionLocked),
      max_selection_limit:
        typeof data.maxSelectionLimit === "number" &&
        data.maxSelectionLimit > 0
          ? Math.floor(data.maxSelectionLimit)
          : 0,
      allow_downloads: data.allowDownloads !== false,
      sort_order: normalizeSortOrder(data.sortOrder),
      selection_deadline: data.selectionDeadline?.trim() || null,
      expiry_date: data.expiryDate?.trim() || null,
      watermark_overlay: Boolean(data.watermarkOverlay),
      watermark_downloads: data.watermarkDownloads !== false,
      ai_engine: normalizeAiEngine(data.aiEngine),
      live_auto_index: Boolean(data.liveAutoIndex),
    })
    .select("*")
    .single<ClientGalleryRecord>();

  if (error) {
    if (error.code === "23505") {
      throw new Error(
        `The slug "${slug}" is already taken. Please choose another URL slug.`,
      );
    }
    throw new Error(error.message);
  }

  return mapRowToAdminSummary(inserted);
}

export async function updateAdminGalleryServer(data: {
  password: string;
  id: string;
  clientName: string;
  slug: string;
  driveFolderInput: string;
  editedDriveFolderInput?: string;
  brand: GalleryBrand;
  pinCode?: string;
  eventDate?: string;
  selectionLocked?: boolean;
  maxSelectionLimit?: number;
  allowDownloads?: boolean;
  sortOrder?: GallerySortOrder;
  selectionDeadline?: string;
  expiryDate?: string;
  watermarkOverlay?: boolean;
  watermarkDownloads?: boolean;
  aiEngine?: GalleryAiEngine;
  liveAutoIndex?: boolean;
}): Promise<AdminGallerySummary> {
  assertAdminPassword(data.password);

  if (!data.id) throw new Error("Gallery ID is required.");
  const clientName = data.clientName.trim();
  const slug = normalizeSlug(data.slug);
  if (!clientName) throw new Error("Client name is required.");
  if (!slug) throw new Error("Custom URL slug is required.");

  const { driveFolderId, editedDriveFolderId } = resolveDriveFolderLinks(
    data.driveFolderInput,
    data.editedDriveFolderInput,
  );

  const cleanPin = data.pinCode ? data.pinCode.trim() : null;
  if (cleanPin && !/^\d{4}$/.test(cleanPin)) {
    throw new Error("Client PIN must be exactly 4 digits (or left blank).");
  }

  const supabase = getSupabaseAdminClient();
  const { data: updated, error } = await supabase
    .from("client_galleries")
    .update({
      client_name: clientName,
      slug,
      drive_folder_id: driveFolderId,
      edited_drive_folder_id: editedDriveFolderId,
      brand: data.brand === "cocoon" ? "cocoon" : "weddings",
      pin_code: cleanPin || null,
      event_date: data.eventDate?.trim() || null,
      selection_locked: Boolean(data.selectionLocked),
      max_selection_limit:
        typeof data.maxSelectionLimit === "number" &&
        data.maxSelectionLimit > 0
          ? Math.floor(data.maxSelectionLimit)
          : 0,
      allow_downloads: data.allowDownloads !== false,
      sort_order: normalizeSortOrder(data.sortOrder),
      selection_deadline: data.selectionDeadline?.trim() || null,
      expiry_date: data.expiryDate?.trim() || null,
      watermark_overlay: Boolean(data.watermarkOverlay),
      watermark_downloads: data.watermarkDownloads !== false,
      ai_engine: normalizeAiEngine(data.aiEngine),
      live_auto_index: Boolean(data.liveAutoIndex),
    })
    .eq("id", data.id)
    .select("*")
    .single<ClientGalleryRecord>();

  if (error) {
    if (error.code === "23505") {
      throw new Error(
        `The slug "${slug}" is already taken. Please choose another URL slug.`,
      );
    }
    throw new Error(error.message);
  }

  return mapRowToAdminSummary(updated);
}

export async function updateAdminGallerySettingsServer(data: {
  password: string;
  id: string;
  patch: Partial<GallerySettingsFields>;
}): Promise<AdminGallerySummary> {
  assertAdminPassword(data.password);
  if (!data.id) throw new Error("Gallery ID is required.");

  const updatePayload: Record<string, unknown> = {};
  if (typeof data.patch.selection_locked === "boolean") {
    updatePayload.selection_locked = data.patch.selection_locked;
  }
  if (typeof data.patch.max_selection_limit === "number") {
    updatePayload.max_selection_limit =
      data.patch.max_selection_limit > 0
        ? Math.floor(data.patch.max_selection_limit)
        : 0;
  }
  if (typeof data.patch.allow_downloads === "boolean") {
    updatePayload.allow_downloads = data.patch.allow_downloads;
  }
  if (data.patch.sort_order !== undefined) {
    updatePayload.sort_order = normalizeSortOrder(data.patch.sort_order);
  }
  if (data.patch.selection_deadline !== undefined) {
    updatePayload.selection_deadline =
      data.patch.selection_deadline?.trim() || null;
  }
  if (data.patch.expiry_date !== undefined) {
    updatePayload.expiry_date = data.patch.expiry_date?.trim() || null;
  }
  if (typeof data.patch.watermark_overlay === "boolean") {
    updatePayload.watermark_overlay = data.patch.watermark_overlay;
  }
  if (typeof data.patch.watermark_downloads === "boolean") {
    updatePayload.watermark_downloads = data.patch.watermark_downloads;
  }
  if (data.patch.ai_engine !== undefined) {
    updatePayload.ai_engine = normalizeAiEngine(data.patch.ai_engine);
  }
  if (typeof data.patch.live_auto_index === "boolean") {
    updatePayload.live_auto_index = data.patch.live_auto_index;
  }

  const supabase = getSupabaseAdminClient();
  const { data: updated, error } = await supabase
    .from("client_galleries")
    .update(updatePayload)
    .eq("id", data.id)
    .select("*")
    .single<ClientGalleryRecord>();

  if (error) {
    throw new Error(error.message);
  }

  return mapRowToAdminSummary(updated);
}

export async function listAdminGalleryPhotosServer(
  password: string,
  driveFolderInput?: string,
  editedDriveFolderInput?: string,
): Promise<{
  categories: DriveGalleryCategory[];
  photos: DriveGalleryPhoto[];
}> {
  assertAdminPassword(password);
  const rawInput = driveFolderInput?.trim() ?? "";
  const editedInput = editedDriveFolderInput?.trim() ?? "";
  const emptyFolder = { categories: [], photos: [] };

  const [rawRes, editedRes] = await Promise.all([
    rawInput ? syncDriveGalleryFolder(rawInput) : Promise.resolve(emptyFolder),
    editedInput
      ? syncDriveGalleryFolder(editedInput)
      : Promise.resolve(emptyFolder),
  ]);

  if (!rawInput) return editedRes;
  if (!editedInput) return rawRes;

  const seenIds = new Set<string>();
  const combinedPhotos: DriveGalleryPhoto[] = [];

  for (const photo of editedRes.photos) {
    if (seenIds.has(photo.id)) continue;
    seenIds.add(photo.id);
    combinedPhotos.push({
      ...photo,
      category: `Edited · ${photo.category}`,
      categoryId: `edited_${photo.categoryId}`,
    });
  }
  for (const photo of rawRes.photos) {
    if (seenIds.has(photo.id)) continue;
    seenIds.add(photo.id);
    combinedPhotos.push(photo);
  }

  const combinedCategories: DriveGalleryCategory[] = [
    ...(editedRes.photos.length > 0
      ? [
          {
            id: "edited_all",
            name: "Edited Photos",
            count: editedRes.photos.length,
          },
        ]
      : []),
    ...rawRes.categories,
  ];

  return {
    categories: combinedCategories,
    photos: combinedPhotos,
  };
}

export async function updateAdminGalleryCoverServer(
  password: string,
  id: string,
  coverPhotoId: string | null,
  coverFocalPoint?: string | null,
): Promise<AdminGallerySummary> {
  assertAdminPassword(password);
  if (!id) throw new Error("Gallery ID is required.");

  const cleanCoverId = coverPhotoId ? coverPhotoId.trim() : null;
  const updatePayload: {
    cover_photo_id: string | null;
    cover_focal_point?: string;
  } = {
    cover_photo_id: cleanCoverId || null,
  };
  if (coverFocalPoint !== undefined) {
    updatePayload.cover_focal_point = normalizeFocalPoint(coverFocalPoint);
  }

  const supabase = getSupabaseAdminClient();
  const { data: updated, error } = await supabase
    .from("client_galleries")
    .update(updatePayload)
    .eq("id", id)
    .select("*")
    .single<ClientGalleryRecord>();

  if (error) {
    throw new Error(error.message);
  }

  return mapRowToAdminSummary(updated);
}

export async function deleteAdminGalleryServer(
  password: string,
  id: string,
): Promise<{ deletedId: string; warnings: string[] }> {
  assertAdminPassword(password);
  if (!id) throw new Error("Gallery ID is required.");

  const supabase = getSupabaseAdminClient();
  const warnings: string[] = [];

  // Read gallery metadata first so we can clean up AI storage & Rekognition collections
  // while leaving Google Drive / Google Cloud 100% untouched.
  const { data: existing, error: fetchErr } = await supabase
    .from("client_galleries")
    .select("id, ai_engine, face_index_path")
    .eq("id", id)
    .maybeSingle<{
      id: string;
      ai_engine?: string | null;
      face_index_path?: string | null;
    }>();

  if (fetchErr) {
    throw new Error(fetchErr.message);
  }

  if (existing?.face_index_path) {
    try {
      const storagePath = existing.face_index_path.trim() || `${id}.json`;
      await supabase.storage.from(FACE_INDEX_BUCKET).remove([storagePath]);
    } catch (err) {
      warnings.push(
        err instanceof Error
          ? `Face index file cleanup warning: ${err.message}`
          : "Could not remove face index JSON.",
      );
    }
  }

  if (existing?.ai_engine === "pro") {
    const awsRes = await deleteAwsRekognitionCollection(id);
    if (!awsRes.deleted && awsRes.warning) {
      warnings.push(`AWS Rekognition cleanup warning: ${awsRes.warning}`);
    }
  }

  const { error } = await supabase.from("client_galleries").delete().eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  return { deletedId: id, warnings };
}

/* ---------- Live AI Indexing, Guest Registration & Notifications ---------- */

export async function getGalleryRegisterInfoServer(slugInput: string): Promise<
  | { status: "not_found" }
  | { status: "expired"; clientName: string; brand: GalleryBrand }
  | {
      status: "ok";
      galleryId: string;
      clientName: string;
      slug: string;
      brand: GalleryBrand;
      eventDate: string | null;
      aiEngine: GalleryAiEngine;
      hasIndex: boolean;
    }
> {
  const slug = normalizeSlug(slugInput);
  if (!slug) return { status: "not_found" };

  const supabase = getSupabaseAdminClient();
  const { data: row, error } = await supabase
    .from("client_galleries")
    .select(
      "id, client_name, slug, brand, event_date, expiry_date, ai_engine, face_index_path",
    )
    .eq("slug", slug)
    .maybeSingle<ClientGalleryRecord>();

  if (error || !row) return { status: "not_found" };

  const brand: GalleryBrand = row.brand === "cocoon" ? "cocoon" : "weddings";
  if (isDateExpired(row.expiry_date)) {
    return { status: "expired", clientName: row.client_name, brand };
  }

  return {
    status: "ok",
    galleryId: row.id,
    clientName: row.client_name,
    slug: row.slug,
    brand,
    eventDate: row.event_date,
    aiEngine: normalizeAiEngine(row.ai_engine),
    hasIndex: Boolean(row.face_index_path?.trim()),
  };
}

export async function registerGalleryGuestServer(data: {
  slug: string;
  fullName: string;
  email?: string;
  whatsappNumber?: string;
  notifyEmail: boolean;
  notifyWhatsapp: boolean;
  faceEmbedding: number[];
}): Promise<{ guestId: string; matchedCount: number }> {
  const slug = normalizeSlug(data.slug);
  const fullName = data.fullName.trim();
  const email = data.email?.trim() || null;
  const whatsappNumber = data.whatsappNumber?.trim() || null;

  if (!slug) throw new Error("Invalid gallery link.");
  if (!fullName) throw new Error("Full Name is required.");
  if (
    !Array.isArray(data.faceEmbedding) ||
    data.faceEmbedding.length < 64 ||
    data.faceEmbedding.some((n) => typeof n !== "number" || !Number.isFinite(n))
  ) {
    throw new Error("A valid selfie face scan is required.");
  }

  const supabase = getSupabaseAdminClient();
  const { data: gallery, error: galleryErr } = await supabase
    .from("client_galleries")
    .select("id, expiry_date, face_index_path")
    .eq("slug", slug)
    .maybeSingle<{
      id: string;
      expiry_date: string | null;
      face_index_path: string | null;
    }>();

  if (galleryErr || !gallery) {
    throw new Error("Gallery not found.");
  }
  if (isDateExpired(gallery.expiry_date)) {
    throw new Error("This gallery link has expired.");
  }

  let matchedPhotoIds: string[] = [];
  if (gallery.face_index_path?.trim()) {
    const indexData = await loadFaceIndexFromStorage(
      supabase,
      gallery.face_index_path.trim(),
    );
    if (indexData) {
      matchedPhotoIds = findMatchingPhotoIds(
        data.faceEmbedding,
        indexData.photos,
      );
    }
  }

  const guestId = crypto.randomUUID();
  const { error: insertErr } = await supabase
    .from("guest_registrations")
    .insert({
      id: guestId,
      gallery_id: gallery.id,
      full_name: fullName,
      email,
      whatsapp_number: whatsappNumber,
      notify_email: Boolean(data.notifyEmail && email),
      notify_whatsapp: Boolean(data.notifyWhatsapp && whatsappNumber),
      face_embedding: data.faceEmbedding,
      matched_photo_ids: matchedPhotoIds,
    });

  if (insertErr) {
    throw new Error(insertErr.message || "Failed to save guest registration.");
  }

  return {
    guestId,
    matchedCount: matchedPhotoIds.length,
  };
}

export async function searchGuestFaceInGalleryServer(data: {
  slug: string;
  pin?: string;
  faceEmbedding: number[];
}): Promise<{ photoIds: string[] }> {
  const slug = normalizeSlug(data.slug);
  if (!slug) throw new Error("Gallery not found.");
  if (
    !Array.isArray(data.faceEmbedding) ||
    data.faceEmbedding.length < 64
  ) {
    throw new Error("Valid face embedding required.");
  }

  const supabase = getSupabaseAdminClient();
  const { data: row, error } = await supabase
    .from("client_galleries")
    .select("id, pin_code, expiry_date, ai_engine, face_index_path")
    .eq("slug", slug)
    .maybeSingle<ClientGalleryRecord>();

  if (error || !row) throw new Error("Gallery not found.");
  if (isDateExpired(row.expiry_date)) throw new Error("Gallery link expired.");
  const expectedPin = row.pin_code?.trim();
  if (expectedPin && data.pin?.trim() !== expectedPin) {
    throw new Error("Valid gallery PIN required.");
  }
  if (!row.face_index_path?.trim()) {
    return { photoIds: [] };
  }

  const indexData = await loadFaceIndexFromStorage(
    supabase,
    row.face_index_path.trim(),
  );
  if (!indexData) {
    return { photoIds: [] };
  }

  return {
    photoIds: findMatchingPhotoIds(data.faceEmbedding, indexData.photos),
  };
}

export async function fetchAdminDriveThumbnailServer(
  password: string,
  fileId: string,
): Promise<Response> {
  assertAdminPassword(password);
  const cleanFileId = fileId.replace(/[^A-Za-z0-9_-]/g, "");
  if (!cleanFileId) {
    return new Response("Invalid file ID.", { status: 400 });
  }
  const apiKey = getServerEnv("GOOGLE_DRIVE_API_KEY");
  const candidateUrls = [
    `https://lh3.googleusercontent.com/d/${cleanFileId}=s800`,
    `https://drive.google.com/thumbnail?id=${cleanFileId}&sz=w800`,
    ...(apiKey
      ? [
          `https://www.googleapis.com/drive/v3/files/${cleanFileId}?alt=media&supportsAllDrives=true&key=${encodeURIComponent(apiKey)}`,
        ]
      : []),
  ];

  for (const url of candidateUrls) {
    try {
      const res = await fetch(url);
      const ct = res.headers.get("content-type") ?? "";
      if (res.ok && res.body && ct.startsWith("image/")) {
        return new Response(res.body, {
          status: 200,
          headers: {
            "Content-Type": ct,
            "Cache-Control": "private, max-age=600",
          },
        });
      }
    } catch {
      // Try fallback URL
    }
  }

  return new Response("Unable to load Drive thumbnail.", { status: 502 });
}

export async function getAdminFaceIndexServer(
  password: string,
  galleryId: string,
): Promise<FaceIndexFileData | null> {
  assertAdminPassword(password);
  if (!galleryId) return null;
  const supabase = getSupabaseAdminClient();
  return loadFaceIndexFromStorage(supabase, `${galleryId}.json`);
}

function mapGuestRow(row: GuestRegistrationRecord): AdminGuestRegistrationItem {
  return {
    id: row.id,
    created_at: row.created_at,
    gallery_id: row.gallery_id,
    full_name: row.full_name,
    email: row.email,
    whatsapp_number: row.whatsapp_number,
    notify_email: Boolean(row.notify_email),
    notify_whatsapp: Boolean(row.notify_whatsapp),
    face_embedding: Array.isArray(row.face_embedding) ? row.face_embedding : null,
    matched_photo_ids: Array.isArray(row.matched_photo_ids)
      ? row.matched_photo_ids.filter((x): x is string => typeof x === "string")
      : [],
    email_sent_at: row.email_sent_at ?? null,
    whatsapp_sent_at: row.whatsapp_sent_at ?? null,
  };
}

export async function listAdminGalleryGuestsServer(
  password: string,
  galleryId?: string,
): Promise<AdminGuestRegistrationItem[]> {
  assertAdminPassword(password);
  const supabase = getSupabaseAdminClient();
  let query = supabase
    .from("guest_registrations")
    .select("*")
    .order("created_at", { ascending: false });

  if (galleryId?.trim()) {
    query = query.eq("gallery_id", galleryId.trim());
  }

  const { data: rows, error } = await query;
  if (error) {
    throw new Error(error.message);
  }
  return ((rows ?? []) as GuestRegistrationRecord[]).map(mapGuestRow);
}

export async function deleteAdminGuestServer(
  password: string,
  guestId: string,
): Promise<{ deletedId: string }> {
  assertAdminPassword(password);
  if (!guestId) throw new Error("Guest ID is required.");
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase
    .from("guest_registrations")
    .delete()
    .eq("id", guestId);
  if (error) throw new Error(error.message);
  return { deletedId: guestId };
}

export async function saveAdminFaceIndexAndMatchServer(data: {
  password: string;
  galleryId: string;
  engine: GalleryAiEngine;
  newPhotoEmbeddings: Record<string, number[][]>;
  newPhotoBoxes?: Record<string, NormalizedFaceBox[]>;
}): Promise<{
  faceIndexPath: string;
  faceIndexedAt: string;
  totalIndexedPhotos: number;
  guests: AdminGuestRegistrationItem[];
}> {
  assertAdminPassword(data.password);
  const galleryId = data.galleryId.trim();
  if (!galleryId) throw new Error("Gallery ID is required.");

  const supabase = getSupabaseAdminClient();
  await ensureFaceIndexesBucket(supabase);

  const storagePath = `${galleryId}.json`;
  const existing = await loadFaceIndexFromStorage(supabase, storagePath);
  const reusePrevious = existing && existing.engine === data.engine;
  const mergedPhotos: Record<string, number[][]> = {
    ...(reusePrevious ? existing.photos : {}),
    ...data.newPhotoEmbeddings,
  };
  const mergedBoxes: Record<string, NormalizedFaceBox[]> = {
    ...(reusePrevious ? (existing.boxes ?? {}) : {}),
    ...(data.newPhotoBoxes ?? {}),
  };

  const nowIso = new Date().toISOString();
  const indexPayload: FaceIndexFileData = {
    version: 1,
    galleryId,
    engine: data.engine,
    updatedAt: nowIso,
    photos: mergedPhotos,
    boxes: mergedBoxes,
  };

  const jsonBlob = new Blob([JSON.stringify(indexPayload)], {
    type: "application/json",
  });
  const { error: uploadErr } = await supabase.storage
    .from(FACE_INDEX_BUCKET)
    .upload(storagePath, jsonBlob, {
      contentType: "application/json",
      upsert: true,
    });

  if (uploadErr) {
    throw new Error(`Failed to upload face index JSON: ${uploadErr.message}`);
  }

  const { error: updateGalleryErr } = await supabase
    .from("client_galleries")
    .update({
      face_index_path: storagePath,
      face_indexed_at: nowIso,
    })
    .eq("id", galleryId);

  if (updateGalleryErr) {
    throw new Error(updateGalleryErr.message);
  }

  const { data: guestRows, error: guestErr } = await supabase
    .from("guest_registrations")
    .select("*")
    .eq("gallery_id", galleryId)
    .order("created_at", { ascending: false });

  if (guestErr) {
    throw new Error(guestErr.message);
  }

  const updatedGuests: AdminGuestRegistrationItem[] = [];
  for (const row of (guestRows ?? []) as GuestRegistrationRecord[]) {
    const embedding = Array.isArray(row.face_embedding)
      ? row.face_embedding
      : null;
    const matchedIds = embedding
      ? findMatchingPhotoIds(embedding, mergedPhotos)
      : [];
    const { data: savedGuest, error: saveErr } = await supabase
      .from("guest_registrations")
      .update({ matched_photo_ids: matchedIds })
      .eq("id", row.id)
      .select("*")
      .single<GuestRegistrationRecord>();

    if (!saveErr && savedGuest) {
      updatedGuests.push(mapGuestRow(savedGuest));
    } else {
      updatedGuests.push({
        ...mapGuestRow(row),
        matched_photo_ids: matchedIds,
      });
    }
  }

  return {
    faceIndexPath: storagePath,
    faceIndexedAt: nowIso,
    totalIndexedPhotos: Object.keys(mergedPhotos).length,
    guests: updatedGuests,
  };
}

export async function triggerAwsRekognitionIndexServer(data: {
  password: string;
  galleryId: string;
  photoIds: string[];
}): Promise<{
  ok: boolean;
  collectionId: string;
  newlyIndexedCount: number;
  totalIndexedFaces: number;
  faceBoxesByPhoto: Record<
    string,
    { Left: number; Top: number; Width: number; Height: number; faceId?: string }[]
  >;
  errors: string[];
}> {
  assertAdminPassword(data.password);
  const { url, serviceRoleKey } = getSupabaseServerConfig();
  const fnUrl = `${url.replace(/\/$/, "")}/functions/v1/aws-rekognition-index`;

  const res = await fetch(fnUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${serviceRoleKey}`,
      apikey: serviceRoleKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      gallery_id: data.galleryId.trim(),
      action: "index",
      photos: data.photoIds.map((id) => ({ id })),
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!res.ok || payload.ok === false) {
    throw new Error(
      typeof payload.error === "string"
        ? payload.error
        : `aws-rekognition-index Edge Function failed (${res.status}). Make sure it is deployed.`,
    );
  }

  return {
    ok: true,
    collectionId: String(payload.collectionId ?? `gallery-${data.galleryId}`),
    newlyIndexedCount: Number(payload.newlyIndexedCount ?? 0),
    totalIndexedFaces: Number(payload.totalIndexedFaces ?? 0),
    faceBoxesByPhoto:
      (payload.faceBoxesByPhoto as Record<
        string,
        { Left: number; Top: number; Width: number; Height: number; faceId?: string }[]
      >) ?? {},
    errors: Array.isArray(payload.errors)
      ? payload.errors.filter((x): x is string => typeof x === "string")
      : [],
  };
}

export async function notifyAdminGalleryGuestsServer(
  password: string,
  galleryId: string,
): Promise<{
  ok: boolean;
  emailsSent: number;
  whatsappsSent: number;
  skipped: number;
  errors: string[];
}> {
  assertAdminPassword(password);
  if (!galleryId.trim()) throw new Error("Gallery ID is required.");

  const { url, serviceRoleKey } = getSupabaseServerConfig();
  const fnUrl = `${url.replace(/\/$/, "")}/functions/v1/notify-guests`;

  const res = await fetch(fnUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${serviceRoleKey}`,
      apikey: serviceRoleKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ gallery_id: galleryId.trim() }),
  });

  const payload = (await res.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!res.ok || payload.ok === false) {
    throw new Error(
      typeof payload.error === "string"
        ? payload.error
        : `notify-guests Edge Function failed (${res.status}). Make sure it is deployed.`,
    );
  }

  return {
    ok: true,
    emailsSent: Number(payload.emailsSent ?? 0),
    whatsappsSent: Number(payload.whatsappsSent ?? 0),
    skipped: Number(payload.skipped ?? 0),
    errors: Array.isArray(payload.errors)
      ? payload.errors.filter((x): x is string => typeof x === "string")
      : [],
  };
}

export async function deleteAdminFaceIndexServer(
  password: string,
  galleryId: string,
): Promise<{ cleared: boolean; warnings: string[] }> {
  assertAdminPassword(password);
  const cleanId = galleryId.trim();
  if (!cleanId) throw new Error("Gallery ID is required.");

  const supabase = getSupabaseAdminClient();
  const warnings: string[] = [];

  const { data: row, error: fetchErr } = await supabase
    .from("client_galleries")
    .select("id, ai_engine, face_index_path")
    .eq("id", cleanId)
    .maybeSingle<{
      id: string;
      ai_engine?: string | null;
      face_index_path?: string | null;
    }>();

  if (fetchErr || !row) {
    throw new Error(fetchErr?.message || "Gallery not found.");
  }

  const storagePath = row.face_index_path?.trim() || `${cleanId}.json`;
  try {
    await supabase.storage.from(FACE_INDEX_BUCKET).remove([storagePath]);
  } catch (err) {
    warnings.push(
      err instanceof Error ? err.message : "Could not delete Storage JSON.",
    );
  }

  if (row.ai_engine === "pro") {
    const awsRes = await deleteAwsRekognitionCollection(cleanId);
    if (!awsRes.deleted && awsRes.warning) {
      warnings.push(awsRes.warning);
    }
  }

  const { error: clearGalleryErr } = await supabase
    .from("client_galleries")
    .update({
      face_index_path: null,
      face_indexed_at: null,
    })
    .eq("id", cleanId);

  if (clearGalleryErr) {
    throw new Error(clearGalleryErr.message);
  }

  const { error: clearGuestsErr } = await supabase
    .from("guest_registrations")
    .update({ matched_photo_ids: [] })
    .eq("gallery_id", cleanId);

  if (clearGuestsErr) {
    warnings.push(
      `Cleared index, but failed to reset guest matches: ${clearGuestsErr.message}`,
    );
  }

  return { cleared: true, warnings };
}

/* ---------- Client Selection Persistence & Original Downloads ---------- */

export async function saveGallerySelectionServer(data: {
  galleryId: string;
  slug: string;
  clientName: string;
  selectedFiles: SelectedGalleryFile[];
  clientNote?: string;
  coverPhotoIds?: string[];
  photoNotes?: Record<string, string>;
  lockSelection?: boolean;
}): Promise<{ selectionId: string; createdAt: string; selectionLocked: boolean }> {
  const galleryId = data.galleryId.trim();
  const slug = normalizeSlug(data.slug);
  const clientName = data.clientName.trim();

  if (!galleryId || !slug) {
    throw new Error("Invalid gallery reference.");
  }
  if (!Array.isArray(data.selectedFiles) || data.selectedFiles.length === 0) {
    throw new Error("Please select at least one photo before completing selection.");
  }

  const cleanFiles: SelectedGalleryFile[] = data.selectedFiles
    .filter((f) => f && typeof f.id === "string" && typeof f.name === "string")
    .map((f) => ({
      id: f.id.trim(),
      name: f.name.trim(),
      folder: (f.folder || "Gallery").trim(),
    }))
    .filter((f) => f.id && f.name);

  if (cleanFiles.length === 0) {
    throw new Error("No valid selected files provided.");
  }

  const supabase = getSupabaseAdminClient();
  const { data: galleryRow, error: galleryErr } = await supabase
    .from("client_galleries")
    .select("id, client_name, slug, selection_locked, max_selection_limit, expiry_date")
    .eq("id", galleryId)
    .eq("slug", slug)
    .maybeSingle<ClientGalleryRecord>();

  if (galleryErr) {
    throw new Error(galleryErr.message);
  }
  if (!galleryRow) {
    throw new Error("Matching client gallery was not found.");
  }
  if (isDateExpired(galleryRow.expiry_date)) {
    throw new Error("This gallery link has expired.");
  }
  if (galleryRow.selection_locked) {
    throw new Error(
      "Album selection has already been completed and locked for this gallery.",
    );
  }
  if (
    galleryRow.max_selection_limit > 0 &&
    cleanFiles.length > galleryRow.max_selection_limit
  ) {
    throw new Error(
      `Selection exceeds the maximum limit of ${galleryRow.max_selection_limit} photos.`,
    );
  }

  const cleanCoverIds = Array.isArray(data.coverPhotoIds)
    ? Array.from(
        new Set(
          data.coverPhotoIds
            .filter((id): id is string => typeof id === "string")
            .map((id) => id.trim())
            .filter((id) => cleanFiles.some((f) => f.id === id)),
        ),
      )
    : [];

  const cleanPhotoNotes: Record<string, string> = {};
  if (data.photoNotes && typeof data.photoNotes === "object") {
    for (const [k, v] of Object.entries(data.photoNotes)) {
      if (typeof v === "string" && v.trim()) {
        cleanPhotoNotes[k] = v.trim();
      }
    }
  }

  const cleanClientNote = data.clientNote?.trim() || null;

  const { data: inserted, error } = await supabase
    .from("gallery_selections")
    .insert({
      gallery_id: galleryRow.id,
      client_name: clientName || galleryRow.client_name,
      selected_files: cleanFiles,
      client_note: cleanClientNote,
      cover_photo_ids: cleanCoverIds,
      photo_notes: cleanPhotoNotes,
    })
    .select("id, created_at")
    .single<{ id: string; created_at: string }>();

  if (error) {
    throw new Error(error.message);
  }

  let lockedNow = false;
  if (data.lockSelection !== false) {
    const { error: lockErr } = await supabase
      .from("client_galleries")
      .update({ selection_locked: true })
      .eq("id", galleryRow.id);

    if (lockErr) {
      throw new Error(lockErr.message);
    }
    lockedNow = true;
  }

  return {
    selectionId: inserted.id,
    createdAt: inserted.created_at,
    selectionLocked: lockedNow,
  };
}

export async function listAdminGallerySelectionsServer(
  password: string,
): Promise<AdminGallerySelectionSummary[]> {
  assertAdminPassword(password);
  const supabase = getSupabaseAdminClient();

  const [selectionsRes, galleriesRes] = await Promise.all([
    supabase
      .from("gallery_selections")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase.from("client_galleries").select("id, slug, brand"),
  ]);

  if (selectionsRes.error) {
    throw new Error(selectionsRes.error.message);
  }

  const galleryMap = new Map<
    string,
    { slug: string; brand: GalleryBrand }
  >();
  if (Array.isArray(galleriesRes.data)) {
    for (const g of galleriesRes.data as {
      id: string;
      slug: string;
      brand: string;
    }[]) {
      galleryMap.set(g.id, {
        slug: g.slug,
        brand: g.brand === "cocoon" ? "cocoon" : "weddings",
      });
    }
  }

  return ((selectionsRes.data ?? []) as GallerySelectionRecord[]).map((row) => {
    const meta = galleryMap.get(row.gallery_id);
    const files = Array.isArray(row.selected_files) ? row.selected_files : [];
    const coverIds = Array.isArray(row.cover_photo_ids)
      ? row.cover_photo_ids
      : [];
    const photoNotes =
      row.photo_notes && typeof row.photo_notes === "object"
        ? row.photo_notes
        : {};
    return {
      id: row.id,
      created_at: row.created_at,
      gallery_id: row.gallery_id,
      client_name: row.client_name,
      selected_files: files,
      client_note: row.client_note ?? null,
      cover_photo_ids: coverIds,
      photo_notes: photoNotes,
      gallery_slug: meta?.slug ?? null,
      brand: meta?.brand ?? "weddings",
    };
  });
}

export async function deleteAdminSelectionServer(
  password: string,
  id: string,
): Promise<{ deletedId: string }> {
  assertAdminPassword(password);
  if (!id) throw new Error("Selection ID is required.");

  const supabase = getSupabaseAdminClient();
  const { error } = await supabase
    .from("gallery_selections")
    .delete()
    .eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  return { deletedId: id };
}

export async function fetchAdminDriveOriginalServer(
  password: string,
  fileId: string,
  fileName?: string,
): Promise<Response> {
  assertAdminPassword(password);
  const apiKey = getServerEnv("GOOGLE_DRIVE_API_KEY");
  if (!apiKey) {
    return new Response(
      "Missing GOOGLE_DRIVE_API_KEY environment variable on the server.",
      { status: 500, headers: { "Content-Type": "text/plain" } },
    );
  }

  const cleanFileId = fileId.replace(/[^A-Za-z0-9_-]/g, "");
  if (!cleanFileId) {
    return new Response("Invalid Google Drive file ID.", {
      status: 400,
      headers: { "Content-Type": "text/plain" },
    });
  }

  const mediaUrl = `https://www.googleapis.com/drive/v3/files/${cleanFileId}?alt=media&supportsAllDrives=true&key=${encodeURIComponent(apiKey)}`;
  const upstream = await fetch(mediaUrl);

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => "");
    return new Response(
      errText || `Failed to download original Drive file (${upstream.status}).`,
      {
        status: upstream.status >= 400 ? upstream.status : 502,
        headers: { "Content-Type": "text/plain" },
      },
    );
  }

  const safeName = (fileName || `${cleanFileId}.jpg`).replace(/["\r\n]/g, "");
  const headers = new Headers();
  headers.set(
    "Content-Type",
    upstream.headers.get("content-type") ?? "application/octet-stream",
  );
  headers.set("Content-Disposition", `attachment; filename="${safeName}"`);
  const contentLength = upstream.headers.get("content-length");
  if (contentLength) {
    headers.set("Content-Length", contentLength);
  }

  return new Response(upstream.body, {
    status: 200,
    headers,
  });
}
