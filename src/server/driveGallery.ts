import { createClient } from "@supabase/supabase-js";
import {
  extractDriveFolderId,
  normalizeSlug,
  type AdminGallerySelectionSummary,
  type AdminGallerySummary,
  type ClientGalleryRecord,
  type DriveGalleryCategory,
  type DriveGalleryPhoto,
  type GalleryBrand,
  type GallerySelectionRecord,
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
 *   drive_folder_id text not null,
 *   brand text not null default 'weddings' check (brand in ('weddings', 'cocoon')),
 *   pin_code text,
 *   event_date text,
 *   cover_photo_id text
 * );
 * alter table public.client_galleries add column if not exists cover_photo_id text;
 * alter table public.client_galleries enable row level security;
 *
 * create table if not exists public.gallery_selections (
 *   id uuid primary key default gen_random_uuid(),
 *   created_at timestamptz not null default now(),
 *   gallery_id uuid not null references public.client_galleries(id) on delete cascade,
 *   client_name text not null,
 *   selected_files jsonb not null default '[]'::jsonb
 * );
 * alter table public.gallery_selections enable row level security;
 */

interface RawDriveFile {
  id: string;
  name: string;
  mimeType: string;
  thumbnailLink?: string;
  webContentLink?: string;
  imageMediaMetadata?: {
    width?: number;
    height?: number;
    rotation?: number;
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
    lightboxUrl: `${baseThumb}=s2400`,
    fallbackGridUrl: `https://drive.google.com/thumbnail?id=${file.id}&sz=w1200`,
    fallbackLightboxUrl: `https://drive.google.com/thumbnail?id=${file.id}&sz=w2400`,
    downloadUrl:
      file.webContentLink ??
      `https://drive.google.com/uc?export=download&id=${file.id}`,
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
        "nextPageToken,files(id,name,mimeType,thumbnailLink,webContentLink,imageMediaMetadata)",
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

  const expectedPin = row.pin_code?.trim();
  if (expectedPin && (!data.pin || data.pin.trim() !== expectedPin)) {
    let coverIdForOg = customCoverId;
    let coverDims: { id: string; width?: number; height?: number } | null =
      null;
    if (!coverIdForOg) {
      coverDims = await getFirstDriveCoverPhoto(row.drive_folder_id);
      coverIdForOg = coverDims?.id ?? null;
    }
    const ogImageUrl = coverIdForOg
      ? `https://lh3.googleusercontent.com/d/${coverIdForOg}=s1200`
      : getDefaultBrandOgImage(brand);

    return {
      status: "pin_required",
      invalidPin: Boolean(data.pin && data.pin.trim() !== expectedPin),
      meta: {
        gallery_id: row.id,
        client_name: row.client_name,
        slug: row.slug,
        brand,
        event_date: row.event_date,
        cover_photo_id: customCoverId,
        og_image_url: ogImageUrl,
        ...getScaledS1200Dimensions(coverDims?.width, coverDims?.height),
      },
    };
  }

  try {
    const { categories, photos } = await syncDriveGalleryFolder(
      row.drive_folder_id,
    );
    const chosenHero = customCoverId
      ? photos.find((p) => p.id === customCoverId) ?? photos[0]
      : photos[0];
    const heroPhotoId = customCoverId ?? chosenHero?.id ?? null;
    const ogImageUrl = heroPhotoId
      ? `https://lh3.googleusercontent.com/d/${heroPhotoId}=s1200`
      : getDefaultBrandOgImage(brand);

    return {
      status: "ok",
      meta: {
        gallery_id: row.id,
        client_name: row.client_name,
        slug: row.slug,
        brand,
        event_date: row.event_date,
        cover_photo_id: customCoverId,
        og_image_url: ogImageUrl,
        ...getScaledS1200Dimensions(chosenHero?.width, chosenHero?.height),
      },
      categories,
      photos,
    };
  } catch (err) {
    const fallbackOg = customCoverId
      ? `https://lh3.googleusercontent.com/d/${customCoverId}=s1200`
      : getDefaultBrandOgImage(brand);
    return {
      status: "error",
      meta: {
        gallery_id: row.id,
        client_name: row.client_name,
        slug: row.slug,
        brand,
        event_date: row.event_date,
        cover_photo_id: customCoverId,
        og_image_url: fallbackOg,
      },
      message:
        err instanceof Error
          ? err.message
          : "Unable to sync photos from Google Drive right now.",
    };
  }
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
    drive_folder_id: row.drive_folder_id,
    brand: row.brand === "cocoon" ? "cocoon" : "weddings",
    has_pin: Boolean(row.pin_code?.trim()),
    pin_code: row.pin_code,
    event_date: row.event_date,
    cover_photo_id: row.cover_photo_id ?? null,
  };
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
  brand: GalleryBrand;
  pinCode?: string;
  eventDate?: string;
}): Promise<AdminGallerySummary> {
  assertAdminPassword(data.password);

  const clientName = data.clientName.trim();
  const slug = normalizeSlug(data.slug);
  if (!clientName) throw new Error("Client name is required.");
  if (!slug) throw new Error("Custom URL slug is required.");

  const driveFolderId = extractDriveFolderId(data.driveFolderInput);
  if (!driveFolderId) {
    throw new Error("Please paste a valid Google Drive folder URL or folder ID.");
  }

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
      brand: data.brand === "cocoon" ? "cocoon" : "weddings",
      pin_code: cleanPin || null,
      event_date: data.eventDate?.trim() || null,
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
  brand: GalleryBrand;
  pinCode?: string;
  eventDate?: string;
}): Promise<AdminGallerySummary> {
  assertAdminPassword(data.password);

  if (!data.id) throw new Error("Gallery ID is required.");
  const clientName = data.clientName.trim();
  const slug = normalizeSlug(data.slug);
  if (!clientName) throw new Error("Client name is required.");
  if (!slug) throw new Error("Custom URL slug is required.");

  const driveFolderId = extractDriveFolderId(data.driveFolderInput);
  if (!driveFolderId) {
    throw new Error("Please paste a valid Google Drive folder URL or folder ID.");
  }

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
      brand: data.brand === "cocoon" ? "cocoon" : "weddings",
      pin_code: cleanPin || null,
      event_date: data.eventDate?.trim() || null,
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

export async function listAdminGalleryPhotosServer(
  password: string,
  driveFolderInput: string,
): Promise<{
  categories: DriveGalleryCategory[];
  photos: DriveGalleryPhoto[];
}> {
  assertAdminPassword(password);
  return syncDriveGalleryFolder(driveFolderInput);
}

export async function updateAdminGalleryCoverServer(
  password: string,
  id: string,
  coverPhotoId: string | null,
): Promise<AdminGallerySummary> {
  assertAdminPassword(password);
  if (!id) throw new Error("Gallery ID is required.");

  const cleanCoverId = coverPhotoId ? coverPhotoId.trim() : null;
  const supabase = getSupabaseAdminClient();
  const { data: updated, error } = await supabase
    .from("client_galleries")
    .update({ cover_photo_id: cleanCoverId || null })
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
}): Promise<{ selectionId: string; createdAt: string }> {
  const galleryId = data.galleryId.trim();
  const slug = normalizeSlug(data.slug);
  const clientName = data.clientName.trim();

  if (!galleryId || !slug) {
    throw new Error("Invalid gallery reference.");
  }
  if (!Array.isArray(data.selectedFiles) || data.selectedFiles.length === 0) {
    throw new Error("Please select at least one photo before saving.");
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
    .select("id, client_name, slug")
    .eq("id", galleryId)
    .eq("slug", slug)
    .maybeSingle<{ id: string; client_name: string; slug: string }>();

  if (galleryErr) {
    throw new Error(galleryErr.message);
  }
  if (!galleryRow) {
    throw new Error("Matching client gallery was not found.");
  }

  const { data: inserted, error } = await supabase
    .from("gallery_selections")
    .insert({
      gallery_id: galleryRow.id,
      client_name: clientName || galleryRow.client_name,
      selected_files: cleanFiles,
    })
    .select("id, created_at")
    .single<{ id: string; created_at: string }>();

  if (error) {
    throw new Error(error.message);
  }

  return {
    selectionId: inserted.id,
    createdAt: inserted.created_at,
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
    return {
      id: row.id,
      created_at: row.created_at,
      gallery_id: row.gallery_id,
      client_name: row.client_name,
      selected_files: files,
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
