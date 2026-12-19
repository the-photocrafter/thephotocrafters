import { createClient } from "@supabase/supabase-js";
import {
  extractDriveFolderId,
  normalizeFocalPoint,
  normalizeSlug,
  normalizeSortOrder,
  type AdminGallerySelectionSummary,
  type AdminGallerySummary,
  type ClientGalleryRecord,
  type DriveGalleryCategory,
  type DriveGalleryPhoto,
  type DownloadQuality,
  type GalleryBrand,
  type GallerySelectionRecord,
  type GallerySettingsFields,
  type GallerySortOrder,
  type LockedSelectionSnapshot,
  type PublicGalleryMeta,
  type PublicGalleryResponse,
  type SelectedGalleryFile,
} from "@/lib/galleryHelpers";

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
 *   watermark_downloads boolean not null default true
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
 *   add column if not exists watermark_downloads boolean not null default true;
 * alter table public.client_galleries enable row level security;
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

function getSupabaseAdminClient() {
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

  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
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

    const [allResult, editedResult, selectionRowsRes] = await Promise.all([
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
    ]);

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
): Promise<{ deletedId: string }> {
  assertAdminPassword(password);
  if (!id) throw new Error("Gallery ID is required.");

  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.from("client_galleries").delete().eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  return { deletedId: id };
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
