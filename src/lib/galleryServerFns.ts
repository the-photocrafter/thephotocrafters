import { createServerFn } from "@tanstack/react-start";
import {
  normalizeSlug,
  normalizeSortOrder,
  type AdminGallerySelectionSummary,
  type AdminGallerySummary,
  type DriveGalleryCategory,
  type DriveGalleryPhoto,
  type DownloadQuality,
  type GalleryBrand,
  type GallerySettingsFields,
  type GallerySortOrder,
  type PublicGalleryResponse,
  type SelectedGalleryFile,
} from "./galleryHelpers";

export const getPublicGallery = createServerFn({ method: "POST" })
  .validator((input: unknown): { slug: string; pin?: string } => {
    const raw = (input ?? {}) as Record<string, unknown>;
    return {
      slug: normalizeSlug(String(raw.slug ?? "")),
      pin: typeof raw.pin === "string" ? raw.pin.trim() : undefined,
    };
  })
  .handler(async ({ data }): Promise<PublicGalleryResponse> => {
    const { getPublicGalleryServer } = await import("@/server/driveGallery");
    return getPublicGalleryServer(data);
  });

export const downloadPublicGalleryPhoto = createServerFn({ method: "POST" })
  .validator(
    (
      input: unknown,
    ): {
      slug: string;
      pin?: string;
      fileId: string;
      fileName?: string;
      quality: DownloadQuality;
      fastUrl?: string;
    } => {
      const raw = (input ?? {}) as Record<string, unknown>;
      return {
        slug: normalizeSlug(String(raw.slug ?? "")),
        pin: typeof raw.pin === "string" ? raw.pin.trim() : undefined,
        fileId: String(raw.fileId ?? "").trim(),
        fileName:
          typeof raw.fileName === "string" ? raw.fileName.trim() : undefined,
        quality: raw.quality === "web" ? "web" : "original",
        fastUrl:
          typeof raw.fastUrl === "string" ? raw.fastUrl.trim() : undefined,
      };
    },
  )
  .handler(async ({ data }): Promise<Response> => {
    const { downloadPublicGalleryPhotoServer } = await import(
      "@/server/driveGallery"
    );
    return downloadPublicGalleryPhotoServer(data);
  });

export const verifyAdminPassword = createServerFn({ method: "POST" })
  .validator((input: unknown): { password: string } => {
    const raw = (input ?? {}) as Record<string, unknown>;
    return { password: String(raw.password ?? "") };
  })
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    const { verifyAdminPasswordServer } = await import("@/server/driveGallery");
    return verifyAdminPasswordServer(data.password);
  });

export const listAdminGalleries = createServerFn({ method: "POST" })
  .validator((input: unknown): { password: string } => {
    const raw = (input ?? {}) as Record<string, unknown>;
    return { password: String(raw.password ?? "") };
  })
  .handler(async ({ data }): Promise<AdminGallerySummary[]> => {
    const { listAdminGalleriesServer } = await import("@/server/driveGallery");
    return listAdminGalleriesServer(data.password);
  });

export interface AdminGalleryMutationInput {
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
}

function parseGalleryMutationInput(
  raw: Record<string, unknown>,
): AdminGalleryMutationInput {
  return {
    password: String(raw.password ?? ""),
    clientName: String(raw.clientName ?? "").trim(),
    slug: normalizeSlug(String(raw.slug ?? "")),
    driveFolderInput: String(raw.driveFolderInput ?? "").trim(),
    editedDriveFolderInput:
      typeof raw.editedDriveFolderInput === "string"
        ? raw.editedDriveFolderInput.trim()
        : "",
    brand: raw.brand === "cocoon" ? "cocoon" : "weddings",
    pinCode: typeof raw.pinCode === "string" ? raw.pinCode.trim() : undefined,
    eventDate:
      typeof raw.eventDate === "string" ? raw.eventDate.trim() : undefined,
    selectionLocked: Boolean(raw.selectionLocked),
    maxSelectionLimit:
      typeof raw.maxSelectionLimit === "number"
        ? Math.max(0, Math.floor(raw.maxSelectionLimit))
        : 0,
    allowDownloads: raw.allowDownloads !== false,
    sortOrder: normalizeSortOrder(raw.sortOrder),
    selectionDeadline:
      typeof raw.selectionDeadline === "string"
        ? raw.selectionDeadline.trim()
        : undefined,
    expiryDate:
      typeof raw.expiryDate === "string" ? raw.expiryDate.trim() : undefined,
    watermarkOverlay: Boolean(raw.watermarkOverlay),
    watermarkDownloads: raw.watermarkDownloads !== false,
  };
}

export const createAdminGallery = createServerFn({ method: "POST" })
  .validator((input: unknown): AdminGalleryMutationInput =>
    parseGalleryMutationInput((input ?? {}) as Record<string, unknown>),
  )
  .handler(async ({ data }): Promise<AdminGallerySummary> => {
    const { createAdminGalleryServer } = await import("@/server/driveGallery");
    return createAdminGalleryServer(data);
  });

export const updateAdminGallery = createServerFn({ method: "POST" })
  .validator(
    (input: unknown): AdminGalleryMutationInput & { id: string } => {
      const raw = (input ?? {}) as Record<string, unknown>;
      return {
        ...parseGalleryMutationInput(raw),
        id: String(raw.id ?? "").trim(),
      };
    },
  )
  .handler(async ({ data }): Promise<AdminGallerySummary> => {
    const { updateAdminGalleryServer } = await import("@/server/driveGallery");
    return updateAdminGalleryServer(data);
  });

export const updateAdminGallerySettings = createServerFn({ method: "POST" })
  .validator(
    (
      input: unknown,
    ): {
      password: string;
      id: string;
      patch: Partial<GallerySettingsFields>;
    } => {
      const raw = (input ?? {}) as Record<string, unknown>;
      const rawPatch = ((raw.patch ?? {}) as Record<string, unknown>);
      const patch: Partial<GallerySettingsFields> = {};
      if (typeof rawPatch.selection_locked === "boolean") {
        patch.selection_locked = rawPatch.selection_locked;
      }
      if (typeof rawPatch.max_selection_limit === "number") {
        patch.max_selection_limit = Math.max(
          0,
          Math.floor(rawPatch.max_selection_limit),
        );
      }
      if (typeof rawPatch.allow_downloads === "boolean") {
        patch.allow_downloads = rawPatch.allow_downloads;
      }
      if (rawPatch.sort_order !== undefined) {
        patch.sort_order = normalizeSortOrder(rawPatch.sort_order);
      }
      if (rawPatch.selection_deadline !== undefined) {
        patch.selection_deadline =
          typeof rawPatch.selection_deadline === "string"
            ? rawPatch.selection_deadline.trim() || null
            : null;
      }
      if (rawPatch.expiry_date !== undefined) {
        patch.expiry_date =
          typeof rawPatch.expiry_date === "string"
            ? rawPatch.expiry_date.trim() || null
            : null;
      }
      if (typeof rawPatch.watermark_overlay === "boolean") {
        patch.watermark_overlay = rawPatch.watermark_overlay;
      }
      if (typeof rawPatch.watermark_downloads === "boolean") {
        patch.watermark_downloads = rawPatch.watermark_downloads;
      }
      return {
        password: String(raw.password ?? ""),
        id: String(raw.id ?? "").trim(),
        patch,
      };
    },
  )
  .handler(async ({ data }): Promise<AdminGallerySummary> => {
    const { updateAdminGallerySettingsServer } = await import(
      "@/server/driveGallery"
    );
    return updateAdminGallerySettingsServer(data);
  });

export const deleteAdminGallery = createServerFn({ method: "POST" })
  .validator((input: unknown): { password: string; id: string } => {
    const raw = (input ?? {}) as Record<string, unknown>;
    return {
      password: String(raw.password ?? ""),
      id: String(raw.id ?? "").trim(),
    };
  })
  .handler(async ({ data }): Promise<{ deletedId: string }> => {
    const { deleteAdminGalleryServer } = await import("@/server/driveGallery");
    return deleteAdminGalleryServer(data.password, data.id);
  });

export const listAdminGalleryPhotos = createServerFn({ method: "POST" })
  .validator(
    (
      input: unknown,
    ): {
      password: string;
      driveFolderInput?: string;
      editedDriveFolderInput?: string;
    } => {
      const raw = (input ?? {}) as Record<string, unknown>;
      return {
        password: String(raw.password ?? ""),
        driveFolderInput:
          typeof raw.driveFolderInput === "string"
            ? raw.driveFolderInput.trim()
            : "",
        editedDriveFolderInput:
          typeof raw.editedDriveFolderInput === "string"
            ? raw.editedDriveFolderInput.trim()
            : "",
      };
    },
  )
  .handler(
    async ({
      data,
    }): Promise<{
      categories: DriveGalleryCategory[];
      photos: DriveGalleryPhoto[];
    }> => {
      const { listAdminGalleryPhotosServer } = await import(
        "@/server/driveGallery"
      );
      return listAdminGalleryPhotosServer(
        data.password,
        data.driveFolderInput,
        data.editedDriveFolderInput,
      );
    },
  );

export const updateAdminGalleryCover = createServerFn({ method: "POST" })
  .validator(
    (
      input: unknown,
    ): {
      password: string;
      id: string;
      coverPhotoId: string | null;
      coverFocalPoint?: string | null;
    } => {
      const raw = (input ?? {}) as Record<string, unknown>;
      return {
        password: String(raw.password ?? ""),
        id: String(raw.id ?? "").trim(),
        coverPhotoId:
          typeof raw.coverPhotoId === "string" && raw.coverPhotoId.trim()
            ? raw.coverPhotoId.trim()
            : null,
        coverFocalPoint:
          typeof raw.coverFocalPoint === "string"
            ? raw.coverFocalPoint.trim()
            : raw.coverFocalPoint === null
              ? null
              : undefined,
      };
    },
  )
  .handler(async ({ data }): Promise<AdminGallerySummary> => {
    const { updateAdminGalleryCoverServer } = await import(
      "@/server/driveGallery"
    );
    return updateAdminGalleryCoverServer(
      data.password,
      data.id,
      data.coverPhotoId,
      data.coverFocalPoint,
    );
  });

export const saveGallerySelection = createServerFn({ method: "POST" })
  .validator(
    (
      input: unknown,
    ): {
      galleryId: string;
      slug: string;
      clientName: string;
      selectedFiles: SelectedGalleryFile[];
      clientNote?: string;
      coverPhotoIds?: string[];
      photoNotes?: Record<string, string>;
      lockSelection?: boolean;
    } => {
      const raw = (input ?? {}) as Record<string, unknown>;
      const rawFiles = Array.isArray(raw.selectedFiles) ? raw.selectedFiles : [];
      const selectedFiles: SelectedGalleryFile[] = rawFiles.map((item) => {
        const entry = (item ?? {}) as Record<string, unknown>;
        return {
          id: String(entry.id ?? ""),
          name: String(entry.name ?? ""),
          folder: String(entry.folder ?? "Gallery"),
        };
      });
      const rawCovers = Array.isArray(raw.coverPhotoIds)
        ? raw.coverPhotoIds.filter((x): x is string => typeof x === "string")
        : [];
      const rawNotes: Record<string, string> = {};
      if (raw.photoNotes && typeof raw.photoNotes === "object") {
        for (const [k, v] of Object.entries(
          raw.photoNotes as Record<string, unknown>,
        )) {
          if (typeof v === "string" && v.trim()) {
            rawNotes[k] = v.trim();
          }
        }
      }
      return {
        galleryId: String(raw.galleryId ?? "").trim(),
        slug: normalizeSlug(String(raw.slug ?? "")),
        clientName: String(raw.clientName ?? "").trim(),
        selectedFiles,
        clientNote:
          typeof raw.clientNote === "string" ? raw.clientNote.trim() : undefined,
        coverPhotoIds: rawCovers,
        photoNotes: rawNotes,
        lockSelection: raw.lockSelection !== false,
      };
    },
  )
  .handler(
    async ({
      data,
    }): Promise<{
      selectionId: string;
      createdAt: string;
      selectionLocked: boolean;
    }> => {
      const { saveGallerySelectionServer } = await import(
        "@/server/driveGallery"
      );
      return saveGallerySelectionServer(data);
    },
  );

export const listAdminGallerySelections = createServerFn({ method: "POST" })
  .validator((input: unknown): { password: string } => {
    const raw = (input ?? {}) as Record<string, unknown>;
    return { password: String(raw.password ?? "") };
  })
  .handler(async ({ data }): Promise<AdminGallerySelectionSummary[]> => {
    const { listAdminGallerySelectionsServer } = await import(
      "@/server/driveGallery"
    );
    return listAdminGallerySelectionsServer(data.password);
  });

export const deleteAdminSelection = createServerFn({ method: "POST" })
  .validator((input: unknown): { password: string; id: string } => {
    const raw = (input ?? {}) as Record<string, unknown>;
    return {
      password: String(raw.password ?? ""),
      id: String(raw.id ?? "").trim(),
    };
  })
  .handler(async ({ data }): Promise<{ deletedId: string }> => {
    const { deleteAdminSelectionServer } = await import(
      "@/server/driveGallery"
    );
    return deleteAdminSelectionServer(data.password, data.id);
  });

export const fetchAdminDriveOriginal = createServerFn({ method: "POST" })
  .validator(
    (
      input: unknown,
    ): { password: string; fileId: string; fileName?: string } => {
      const raw = (input ?? {}) as Record<string, unknown>;
      return {
        password: String(raw.password ?? ""),
        fileId: String(raw.fileId ?? "").trim(),
        fileName:
          typeof raw.fileName === "string" ? raw.fileName.trim() : undefined,
      };
    },
  )
  .handler(async ({ data }): Promise<Response> => {
    const { fetchAdminDriveOriginalServer } = await import(
      "@/server/driveGallery"
    );
    return fetchAdminDriveOriginalServer(
      data.password,
      data.fileId,
      data.fileName,
    );
  });
