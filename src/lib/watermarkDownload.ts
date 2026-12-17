import type { GalleryBrand } from "./galleryHelpers";
import { downloadPublicGalleryPhoto } from "./galleryServerFns";

export function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function sampleCornerLuminanceFast(
  sourceCanvas: HTMLCanvasElement,
  x: number,
  y: number,
  width: number,
  height: number,
): number {
  const sampleSize = 36;
  const probe = document.createElement("canvas");
  probe.width = sampleSize;
  probe.height = sampleSize;
  const pCtx = probe.getContext("2d");
  if (!pCtx) return 128;

  const safeX = Math.max(0, Math.floor(x));
  const safeY = Math.max(0, Math.floor(y));
  const safeW = Math.max(
    1,
    Math.min(Math.floor(width), sourceCanvas.width - safeX),
  );
  const safeH = Math.max(
    1,
    Math.min(Math.floor(height), sourceCanvas.height - safeY),
  );

  // Downscale only the target corner onto a tiny 36x36 canvas for near-instant sampling
  pCtx.drawImage(
    sourceCanvas,
    safeX,
    safeY,
    safeW,
    safeH,
    0,
    0,
    sampleSize,
    sampleSize,
  );

  const { data } = pCtx.getImageData(0, 0, sampleSize, sampleSize);
  let totalLuminance = 0;
  let sampleCount = 0;

  for (let i = 0; i < data.length; i += 4) {
    totalLuminance +=
      0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sampleCount += 1;
  }

  return sampleCount > 0 ? totalLuminance / sampleCount : 128;
}

function createTintedLogoCanvas(
  logoImg: HTMLImageElement,
  targetWidth: number,
  targetHeight: number,
  isDarkCorner: boolean,
): HTMLCanvasElement {
  const offscreen = document.createElement("canvas");
  offscreen.width = targetWidth;
  offscreen.height = targetHeight;
  const oCtx = offscreen.getContext("2d");
  if (!oCtx) return offscreen;

  try {
    oCtx.filter = isDarkCorner ? "brightness(0) invert(1)" : "brightness(0)";
  } catch {
    // Ignore unsupported ctx.filter
  }
  oCtx.drawImage(logoImg, 0, 0, targetWidth, targetHeight);
  oCtx.filter = "none";
  oCtx.globalCompositeOperation = "source-in";
  oCtx.fillStyle = isDarkCorner ? "#ffffff" : "#000000";
  oCtx.fillRect(0, 0, targetWidth, targetHeight);
  oCtx.globalCompositeOperation = "source-over";

  return offscreen;
}

export async function downloadGalleryPhotoWithWatermark(options: {
  slug: string;
  pin?: string;
  fileId: string;
  fileName: string;
  fastUrl?: string;
  brand: GalleryBrand;
  watermarkDownloads: boolean;
}) {
  const response = await downloadPublicGalleryPhoto({
    data: {
      slug: options.slug,
      pin: options.pin,
      fileId: options.fileId,
      fileName: options.fileName,
      fastUrl: options.fastUrl,
    },
  });

  const rawBlob = await response.blob();

  if (!options.watermarkDownloads) {
    triggerBrowserDownload(rawBlob, options.fileName);
    return;
  }

  const photoObjectUrl = URL.createObjectURL(rawBlob);
  try {
    const logoSrc =
      options.brand === "cocoon" ? "/cocoon-logo.png" : "/logo.png";

    const [photoImg, logoImg] = await Promise.all([
      loadImage(photoObjectUrl),
      loadImage(logoSrc),
    ]);

    const canvas = document.createElement("canvas");
    canvas.width = photoImg.naturalWidth;
    canvas.height = photoImg.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      triggerBrowserDownload(rawBlob, options.fileName);
      return;
    }

    ctx.drawImage(photoImg, 0, 0, canvas.width, canvas.height);

    const logoRatio =
      logoImg.naturalHeight > 0 && logoImg.naturalWidth > 0
        ? logoImg.naturalHeight / logoImg.naturalWidth
        : 1;

    // Scale watermark proportionally (~14–16% of image width; keep square mark balanced on tall shots)
    const rawTargetW = Math.round(canvas.width * 0.15);
    const targetW =
      logoRatio > 0.7
        ? Math.min(rawTargetW, Math.round(canvas.height * 0.14))
        : rawTargetW;
    const targetH = Math.max(1, Math.round(targetW * logoRatio));

    const padding = Math.max(
      20,
      Math.round(Math.min(canvas.width, canvas.height) * 0.03),
    );
    // Bottom-left placement matching studio watermark style
    const destX = padding;
    const destY = Math.max(0, canvas.height - padding - targetH);

    const avgLuminance = sampleCornerLuminanceFast(
      canvas,
      destX,
      destY,
      targetW,
      targetH,
    );
    const isDarkCorner = avgLuminance < 140;

    const tintedLogo = createTintedLogoCanvas(
      logoImg,
      targetW,
      targetH,
      isDarkCorner,
    );

    ctx.save();
    ctx.globalAlpha = isDarkCorner ? 0.78 : 0.75;
    ctx.drawImage(tintedLogo, destX, destY, targetW, targetH);
    ctx.restore();

    const watermarkedBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error("Canvas image export failed."));
        },
        "image/jpeg",
        0.92,
      );
    });

    triggerBrowserDownload(watermarkedBlob, options.fileName);
  } finally {
    URL.revokeObjectURL(photoObjectUrl);
  }
}
