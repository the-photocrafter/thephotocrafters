import { roundEmbedding, type NormalizedFaceBox } from "./galleryHelpers";

type FaceApiModule = typeof import("@vladmandic/face-api");

let faceApiModulePromise: Promise<FaceApiModule> | null = null;
let selfieModelsPromise: Promise<void> | null = null;
let galleryModelsPromise: Promise<void> | null = null;

const MODEL_URI = "/models/face-api";

async function getFaceApi(): Promise<FaceApiModule> {
  if (!faceApiModulePromise) {
    faceApiModulePromise = import("@vladmandic/face-api");
  }
  return faceApiModulePromise;
}

export async function loadFaceModels(
  mode: "selfie" | "gallery",
): Promise<FaceApiModule> {
  const faceapi = await getFaceApi();

  if (mode === "selfie") {
    if (!selfieModelsPromise) {
      selfieModelsPromise = Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URI),
        faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODEL_URI),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URI),
      ]).then(() => undefined);
    }
    await selfieModelsPromise;
    return faceapi;
  }

  if (!galleryModelsPromise) {
    galleryModelsPromise = Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URI),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URI),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URI),
    ]).then(() => undefined);
  }
  await galleryModelsPromise;
  return faceapi;
}

function blobToHtmlImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode image."));
    };
    img.src = url;
  });
}

function drawResizedCanvas(
  source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
  maxEdge = 960,
): HTMLCanvasElement {
  const rawW =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
        ? source.naturalWidth
        : source.width;
  const rawH =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
        ? source.naturalHeight
        : source.height;

  const w = Math.max(1, rawW);
  const h = Math.max(1, rawH);
  const scale = Math.min(1, maxEdge / Math.max(w, h));

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  }
  return canvas;
}

/**
 * Extracts a single 128-number face embedding locally in the browser.
 * Never uploads or stores the selfie image.
 */
export async function extractSelfieEmbedding(
  source: Blob | HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
): Promise<number[]> {
  const faceapi = await loadFaceModels("selfie");
  const media = source instanceof Blob ? await blobToHtmlImage(source) : source;
  const canvas = drawResizedCanvas(media, 768);

  const detectorOpts = new faceapi.TinyFaceDetectorOptions({
    inputSize: 416,
    scoreThreshold: 0.45,
  });

  const detections = await faceapi
    .detectAllFaces(canvas, detectorOpts)
    .withFaceLandmarks(true)
    .withFaceDescriptors();

  if (!detections || detections.length === 0) {
    throw new Error(
      "No clear face detected in your selfie. Please look straight at the camera in good lighting and try again.",
    );
  }

  // Pick the largest prominent face in case someone is in the background
  let best = detections[0];
  let bestArea =
    best.detection.box.width * best.detection.box.height;
  for (let i = 1; i < detections.length; i++) {
    const area =
      detections[i].detection.box.width * detections[i].detection.box.height;
    if (area > bestArea) {
      best = detections[i];
      bestArea = area;
    }
  }

  return roundEmbedding(best.descriptor);
}

/**
 * Extracts 128-number face embeddings AND normalized bounding boxes for every face in a gallery photo.
 */
export async function extractPhotoFacesFromBlob(blob: Blob): Promise<{
  embeddings: number[][];
  boxes: NormalizedFaceBox[];
}> {
  const faceapi = await loadFaceModels("gallery");
  const img = await blobToHtmlImage(blob);
  const canvas = drawResizedCanvas(img, 1024);

  const detectorOpts = new faceapi.SsdMobilenetv1Options({
    minConfidence: 0.48,
    maxResults: 30,
  });

  const detections = await faceapi
    .detectAllFaces(canvas, detectorOpts)
    .withFaceLandmarks()
    .withFaceDescriptors();

  if (!detections || detections.length === 0) {
    return { embeddings: [], boxes: [] };
  }

  return {
    embeddings: detections.map((d) => roundEmbedding(d.descriptor)),
    boxes: detections.map((d) => ({
      left: Math.max(0, Math.min(1, d.detection.box.x / canvas.width)),
      top: Math.max(0, Math.min(1, d.detection.box.y / canvas.height)),
      width: Math.max(0, Math.min(1, d.detection.box.width / canvas.width)),
      height: Math.max(0, Math.min(1, d.detection.box.height / canvas.height)),
    })),
  };
}

/**
 * Extracts 128-number face embeddings for every face found in a gallery photo blob.
 */
export async function extractPhotoEmbeddingsFromBlob(
  blob: Blob,
): Promise<number[][]> {
  const { embeddings } = await extractPhotoFacesFromBlob(blob);
  return embeddings;
}

export interface NormalizedBoundingBox {
  Left: number;
  Top: number;
  Width: number;
  Height: number;
}

export async function extractPhotoFacesFromBoundingBoxes(
  blob: Blob,
  boxes: NormalizedBoundingBox[],
): Promise<{
  embeddings: number[][];
  boxes: NormalizedFaceBox[];
}> {
  if (!boxes || boxes.length === 0) return { embeddings: [], boxes: [] };
  const faceapi = await loadFaceModels("gallery");
  const img = await blobToHtmlImage(blob);
  const fullCanvas = drawResizedCanvas(img, 1200);
  const descriptors: number[][] = [];
  const normBoxes: NormalizedFaceBox[] = [];

  for (const box of boxes) {
    const padX = box.Width * 0.35;
    const padY = box.Height * 0.35;
    const sx = Math.max(0, Math.floor((box.Left - padX) * fullCanvas.width));
    const sy = Math.max(0, Math.floor((box.Top - padY) * fullCanvas.height));
    const sw = Math.min(
      fullCanvas.width - sx,
      Math.ceil((box.Width + padX * 2) * fullCanvas.width),
    );
    const sh = Math.min(
      fullCanvas.height - sy,
      Math.ceil((box.Height + padY * 2) * fullCanvas.height),
    );
    if (sw < 24 || sh < 24) continue;

    const cropCanvas = document.createElement("canvas");
    const targetSize = Math.max(224, Math.min(480, Math.max(sw, sh)));
    const scale = targetSize / Math.max(sw, sh);
    cropCanvas.width = Math.max(1, Math.round(sw * scale));
    cropCanvas.height = Math.max(1, Math.round(sh * scale));
    const cCtx = cropCanvas.getContext("2d");
    if (!cCtx) continue;
    cCtx.drawImage(
      fullCanvas,
      sx,
      sy,
      sw,
      sh,
      0,
      0,
      cropCanvas.width,
      cropCanvas.height,
    );

    const det = await faceapi
      .detectSingleFace(
        cropCanvas,
        new faceapi.SsdMobilenetv1Options({ minConfidence: 0.25 }),
      )
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (det?.descriptor) {
      descriptors.push(roundEmbedding(det.descriptor));
      normBoxes.push({
        left: Math.max(0, Math.min(1, box.Left)),
        top: Math.max(0, Math.min(1, box.Top)),
        width: Math.max(0, Math.min(1, box.Width)),
        height: Math.max(0, Math.min(1, box.Height)),
      });
    }
  }

  return { embeddings: descriptors, boxes: normBoxes };
}

/**
 * Used alongside AWS Rekognition high-accuracy face bounding boxes:
 * crops each Rekognition-detected face from the thumbnail with generous margin
 * and computes its 128-d face descriptor locally so registered guests match accurately.
 */
export async function extractDescriptorsFromBoundingBoxes(
  blob: Blob,
  boxes: NormalizedBoundingBox[],
): Promise<number[][]> {
  const { embeddings } = await extractPhotoFacesFromBoundingBoxes(blob, boxes);
  return embeddings;
}
