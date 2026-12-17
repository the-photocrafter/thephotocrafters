import { createClient } from "@supabase/supabase-js";
import {
  extractDriveFolderId,
  normalizeSlug,
  type AdminGallerySummary,
  type ClientGalleryRecord,
  type DriveGalleryCategory,
  type DriveGalleryPhoto,
  type GalleryBrand,
  type PublicGalleryMeta,
  type PublicGalleryResponse,
} from "@/lib/galleryHelpers";

/**
 * Expected Supabase table SQL:
 *
 * create table if not exists public.client_galleries (
 *   id uuid primary key default gen_random_uuid(),
 *   created_at timestamptz not null default now(),
 *   client_name text not null,
 *   slug text not null unique,
 *   drive_folder_id text not null,
 *   brand text not null default 'weddings' check (brand in ('weddings', 'cocoon')),
 *   pin_code text,
 *   event_date text
 * );
 * alter table public.client_galleries enable row level security;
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

  const meta: PublicGalleryMeta = {
    client_name: row.client_name,
    slug: row.slug,
    brand: row.brand === "cocoon" ? "cocoon" : "weddings",
    event_date: row.event_date,
  };

  const expectedPin = row.pin_code?.trim();
  if (expectedPin) {
    if (!data.pin) {
      return { status: "pin_required", meta };
    }
    if (data.pin.trim() !== expectedPin) {
      return { status: "pin_required", invalidPin: true, meta };
    }
  }

  try {
    const { categories, photos } = await syncDriveGalleryFolder(
      row.drive_folder_id,
    );
    return { status: "ok", meta, categories, photos };
  } catch (err) {
    return {
      status: "error",
      meta,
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

  return ((rows ?? []) as ClientGalleryRecord[]).map((row) => ({
    id: row.id,
    created_at: row.created_at,
    client_name: row.client_name,
    slug: row.slug,
    drive_folder_id: row.drive_folder_id,
    brand: row.brand === "cocoon" ? "cocoon" : "weddings",
    has_pin: Boolean(row.pin_code?.trim()),
    pin_code: row.pin_code,
    event_date: row.event_date,
  }));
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

  return {
    id: inserted.id,
    created_at: inserted.created_at,
    client_name: inserted.client_name,
    slug: inserted.slug,
    drive_folder_id: inserted.drive_folder_id,
    brand: inserted.brand === "cocoon" ? "cocoon" : "weddings",
    has_pin: Boolean(inserted.pin_code?.trim()),
    pin_code: inserted.pin_code,
    event_date: inserted.event_date,
  };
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

  return {
    id: updated.id,
    created_at: updated.created_at,
    client_name: updated.client_name,
    slug: updated.slug,
    drive_folder_id: updated.drive_folder_id,
    brand: updated.brand === "cocoon" ? "cocoon" : "weddings",
    has_pin: Boolean(updated.pin_code?.trim()),
    pin_code: updated.pin_code,
    event_date: updated.event_date,
  };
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
