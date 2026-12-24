import { createServerFn } from "@tanstack/react-start";
import {
  normalizeAiEngine,
  normalizeSlug,
  normalizeSortOrder,
  type AdminGallerySelectionSummary,
  type AdminGallerySummary,
  type AdminGuestRegistrationItem,
  type DriveGalleryCategory,
  type DriveGalleryPhoto,
  type DownloadQuality,
  type FaceIndexFileData,
  type GalleryAiEngine,
  type GalleryBrand,
  type GallerySettingsFields,
  type GallerySortOrder,
  type NormalizedFaceBox,
  type PublicGalleryResponse,
  type SelectedGalleryFile,
} from "./galleryHelpers";

export const getPublicGallery = createServerFn({ method: "POST" })
  .validator(
    (input: unknown): { slug: string; pin?: string; guestId?: string } => {
      const raw = (input ?? {}) as Record<string, unknown>;
      return {
        slug: normalizeSlug(String(raw.slug ?? "")),
        pin: typeof raw.pin === "string" ? raw.pin.trim() : undefined,
        guestId:
          typeof raw.guestId === "string" && raw.guestId.trim()
            ? raw.guestId.trim()
            : undefined,
      };
    },
  )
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
  aiEngine?: GalleryAiEngine;
  liveAutoIndex?: boolean;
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
    aiEngine: normalizeAiEngine(raw.aiEngine),
    liveAutoIndex: Boolean(raw.liveAutoIndex),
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
      if (rawPatch.ai_engine !== undefined) {
        patch.ai_engine = normalizeAiEngine(rawPatch.ai_engine);
      }
      if (typeof rawPatch.live_auto_index === "boolean") {
        patch.live_auto_index = rawPatch.live_auto_index;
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
  .handler(async ({ data }): Promise<{ deletedId: string; warnings: string[] }> => {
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

export const getGalleryRegisterInfo = createServerFn({ method: "POST" })
  .validator((input: unknown): { slug: string } => {
    const raw = (input ?? {}) as Record<string, unknown>;
    return { slug: normalizeSlug(String(raw.slug ?? "")) };
  })
  .handler(async ({ data }) => {
    const { getGalleryRegisterInfoServer } = await import(
      "@/server/driveGallery"
    );
    return getGalleryRegisterInfoServer(data.slug);
  });

export const registerGalleryGuest = createServerFn({ method: "POST" })
  .validator(
    (
      input: unknown,
    ): {
      slug: string;
      fullName: string;
      email?: string;
      whatsappNumber?: string;
      notifyEmail: boolean;
      notifyWhatsapp: boolean;
      faceEmbedding: number[];
    } => {
      const raw = (input ?? {}) as Record<string, unknown>;
      const rawVec = Array.isArray(raw.faceEmbedding) ? raw.faceEmbedding : [];
      return {
        slug: normalizeSlug(String(raw.slug ?? "")),
        fullName: String(raw.fullName ?? "").trim(),
        email: typeof raw.email === "string" ? raw.email.trim() : undefined,
        whatsappNumber:
          typeof raw.whatsappNumber === "string"
            ? raw.whatsappNumber.trim()
            : undefined,
        notifyEmail: raw.notifyEmail !== false,
        notifyWhatsapp: raw.notifyWhatsapp !== false,
        faceEmbedding: rawVec.map((v) => Number(v)),
      };
    },
  )
  .handler(async ({ data }) => {
    const { registerGalleryGuestServer } = await import(
      "@/server/driveGallery"
    );
    return registerGalleryGuestServer(data);
  });

export const searchGuestFaceInGallery = createServerFn({ method: "POST" })
  .validator(
    (
      input: unknown,
    ): { slug: string; pin?: string; faceEmbedding: number[] } => {
      const raw = (input ?? {}) as Record<string, unknown>;
      const rawVec = Array.isArray(raw.faceEmbedding) ? raw.faceEmbedding : [];
      return {
        slug: normalizeSlug(String(raw.slug ?? "")),
        pin: typeof raw.pin === "string" ? raw.pin.trim() : undefined,
        faceEmbedding: rawVec.map((v) => Number(v)),
      };
    },
  )
  .handler(async ({ data }): Promise<{ photoIds: string[] }> => {
    const { searchGuestFaceInGalleryServer } = await import(
      "@/server/driveGallery"
    );
    return searchGuestFaceInGalleryServer(data);
  });

export const fetchAdminDriveThumbnail = createServerFn({ method: "POST" })
  .validator((input: unknown): { password: string; fileId: string } => {
    const raw = (input ?? {}) as Record<string, unknown>;
    return {
      password: String(raw.password ?? ""),
      fileId: String(raw.fileId ?? "").trim(),
    };
  })
  .handler(async ({ data }): Promise<Response> => {
    const { fetchAdminDriveThumbnailServer } = await import(
      "@/server/driveGallery"
    );
    return fetchAdminDriveThumbnailServer(data.password, data.fileId);
  });

export const getAdminFaceIndex = createServerFn({ method: "POST" })
  .validator((input: unknown): { password: string; galleryId: string } => {
    const raw = (input ?? {}) as Record<string, unknown>;
    return {
      password: String(raw.password ?? ""),
      galleryId: String(raw.galleryId ?? "").trim(),
    };
  })
  .handler(async ({ data }): Promise<FaceIndexFileData | null> => {
    const { getAdminFaceIndexServer } = await import("@/server/driveGallery");
    return getAdminFaceIndexServer(data.password, data.galleryId);
  });

export const saveAdminFaceIndexAndMatch = createServerFn({ method: "POST" })
  .validator(
    (
      input: unknown,
    ): {
      password: string;
      galleryId: string;
      engine: GalleryAiEngine;
      newPhotoEmbeddings: Record<string, number[][]>;
      newPhotoBoxes?: Record<string, NormalizedFaceBox[]>;
    } => {
      const raw = (input ?? {}) as Record<string, unknown>;
      const rawMap =
        raw.newPhotoEmbeddings && typeof raw.newPhotoEmbeddings === "object"
          ? (raw.newPhotoEmbeddings as Record<string, unknown>)
          : {};
      const cleanMap: Record<string, number[][]> = {};
      for (const [k, v] of Object.entries(rawMap)) {
        if (Array.isArray(v)) {
          cleanMap[k] = v
            .filter((vec): vec is unknown[] => Array.isArray(vec))
            .map((vec) => vec.map((n) => Number(n)));
        }
      }
      const rawBoxes =
        raw.newPhotoBoxes && typeof raw.newPhotoBoxes === "object"
          ? (raw.newPhotoBoxes as Record<string, unknown>)
          : {};
      const cleanBoxes: Record<string, NormalizedFaceBox[]> = {};
      for (const [k, v] of Object.entries(rawBoxes)) {
        if (Array.isArray(v)) {
          cleanBoxes[k] = v
            .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === "object"))
            .map((b) => ({
              left: Number(b.left ?? 0),
              top: Number(b.top ?? 0),
              width: Number(b.width ?? 0),
              height: Number(b.height ?? 0),
            }));
        }
      }
      return {
        password: String(raw.password ?? ""),
        galleryId: String(raw.galleryId ?? "").trim(),
        engine: normalizeAiEngine(raw.engine),
        newPhotoEmbeddings: cleanMap,
        newPhotoBoxes: cleanBoxes,
      };
    },
  )
  .handler(async ({ data }) => {
    const { saveAdminFaceIndexAndMatchServer } = await import(
      "@/server/driveGallery"
    );
    return saveAdminFaceIndexAndMatchServer(data);
  });

export const triggerAwsRekognitionIndex = createServerFn({ method: "POST" })
  .validator(
    (
      input: unknown,
    ): { password: string; galleryId: string; photoIds: string[] } => {
      const raw = (input ?? {}) as Record<string, unknown>;
      return {
        password: String(raw.password ?? ""),
        galleryId: String(raw.galleryId ?? "").trim(),
        photoIds: Array.isArray(raw.photoIds)
          ? raw.photoIds.filter((x): x is string => typeof x === "string")
          : [],
      };
    },
  )
  .handler(async ({ data }) => {
    const { triggerAwsRekognitionIndexServer } = await import(
      "@/server/driveGallery"
    );
    return triggerAwsRekognitionIndexServer(data);
  });

export const listAdminGalleryGuests = createServerFn({ method: "POST" })
  .validator(
    (input: unknown): { password: string; galleryId?: string } => {
      const raw = (input ?? {}) as Record<string, unknown>;
      return {
        password: String(raw.password ?? ""),
        galleryId:
          typeof raw.galleryId === "string" ? raw.galleryId.trim() : undefined,
      };
    },
  )
  .handler(async ({ data }): Promise<AdminGuestRegistrationItem[]> => {
    const { listAdminGalleryGuestsServer } = await import(
      "@/server/driveGallery"
    );
    return listAdminGalleryGuestsServer(data.password, data.galleryId);
  });

export const deleteAdminGuest = createServerFn({ method: "POST" })
  .validator((input: unknown): { password: string; guestId: string } => {
    const raw = (input ?? {}) as Record<string, unknown>;
    return {
      password: String(raw.password ?? ""),
      guestId: String(raw.guestId ?? "").trim(),
    };
  })
  .handler(async ({ data }) => {
    const { deleteAdminGuestServer } = await import("@/server/driveGallery");
    return deleteAdminGuestServer(data.password, data.guestId);
  });

export const notifyAdminGalleryGuests = createServerFn({ method: "POST" })
  .validator((input: unknown): { password: string; galleryId: string } => {
    const raw = (input ?? {}) as Record<string, unknown>;
    return {
      password: String(raw.password ?? ""),
      galleryId: String(raw.galleryId ?? "").trim(),
    };
  })
  .handler(async ({ data }) => {
    const { notifyAdminGalleryGuestsServer } = await import(
      "@/server/driveGallery"
    );
    return notifyAdminGalleryGuestsServer(data.password, data.galleryId);
  });

export const deleteAdminFaceIndex = createServerFn({ method: "POST" })
  .validator((input: unknown): { password: string; galleryId: string } => {
    const raw = (input ?? {}) as Record<string, unknown>;
    return {
      password: String(raw.password ?? ""),
      galleryId: String(raw.galleryId ?? "").trim(),
    };
  })
  .handler(async ({ data }) => {
    const { deleteAdminFaceIndexServer } = await import("@/server/driveGallery");
    return deleteAdminFaceIndexServer(data.password, data.galleryId);
  });
