import QRCode from "qrcode";
import { sanitizeFileSystemName, type GalleryBrand } from "./galleryHelpers";

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function downloadGuestRegisterQrPng(options: {
  clientName: string;
  slug: string;
  brand: GalleryBrand;
  origin?: string;
}) {
  const baseOrigin =
    options.origin ||
    (typeof window !== "undefined"
      ? window.location.origin
      : "https://www.photocrafters.in");
  const registerUrl = `${baseOrigin}/gallery/${options.slug}/register`;

  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, registerUrl, {
    width: 720,
    margin: 2,
    errorCorrectionLevel: "H",
    color: {
      dark: "#3f5246",
      light: "#ffffff",
    },
  });

  const width = 1080;
  const height = 1360;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");

  // Background
  ctx.fillStyle = "#faf8f5";
  ctx.fillRect(0, 0, width, height);

  // Outer card frame
  ctx.fillStyle = "#ffffff";
  drawRoundedRect(ctx, 56, 56, width - 112, height - 112, 48);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#3f5246";
  ctx.stroke();

  // Olive top header band
  ctx.fillStyle = "#3f5246";
  drawRoundedRect(ctx, 96, 96, width - 192, 164, 32);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.fillStyle = "#eef2ef";
  ctx.font = "600 26px Montserrat, sans-serif";
  ctx.fillText(
    options.brand === "cocoon"
      ? "COCOON BY THE CRAFTERS"
      : "THE PHOTOCRAFTERS",
    width / 2,
    160,
  );

  ctx.fillStyle = "#ffffff";
  ctx.font = "600 44px Comfortaa, Montserrat, sans-serif";
  const safeTitle = options.clientName.slice(0, 34);
  ctx.fillText(safeTitle, width / 2, 222);

  // QR Container
  ctx.fillStyle = "#ffffff";
  drawRoundedRect(ctx, 165, 316, 750, 750, 36);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(63, 82, 70, 0.18)";
  ctx.stroke();

  ctx.drawImage(qrCanvas, 180, 331, 720, 720);

  // Bottom call to action
  ctx.fillStyle = "#2c3530";
  ctx.font = "700 38px Comfortaa, Montserrat, sans-serif";
  ctx.fillText("Scan for Your Event Photos", width / 2, 1148);

  ctx.fillStyle = "#5f7367";
  ctx.font = "500 25px Montserrat, sans-serif";
  ctx.fillText(
    "Take a quick selfie & get your personal gallery link automatically",
    width / 2,
    1202,
  );

  ctx.fillStyle = "#3f5246";
  ctx.font = "600 20px monospace";
  ctx.fillText(registerUrl, width / 2, 1258);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png"),
  );
  if (!blob) throw new Error("Failed to generate QR image.");

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${sanitizeFileSystemName(options.clientName, "Gallery")} - Guest QR.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
