import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function sha256Hex(message: string | Uint8Array): Promise<string> {
  const bytes =
    typeof message === "string" ? encoder.encode(message) : message;
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return toHex(hash);
}

async function hmacSha256(
  key: ArrayBuffer | Uint8Array,
  message: string,
): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(message));
}

async function getAwsSignatureKey(
  secretKey: string,
  dateStamp: string,
  region: string,
  service: string,
): Promise<ArrayBuffer> {
  const kDate = await hmacSha256(
    encoder.encode(`AWS4${secretKey}`),
    dateStamp,
  );
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, service);
  return hmacSha256(kService, "aws4_request");
}

async function callAwsRekognition(
  action: string,
  payload: Record<string, unknown>,
) {
  const accessKeyId = Deno.env.get("AWS_ACCESS_KEY_ID");
  const secretAccessKey = Deno.env.get("AWS_SECRET_ACCESS_KEY");
  const region = Deno.env.get("AWS_REGION") || "ap-south-1";

  if (!accessKeyId || !secretAccessKey) {
    throw new Error(
      "Missing AWS_ACCESS_KEY_ID or AWS_SECRET_ACCESS_KEY Edge Function secrets.",
    );
  }

  const service = "rekognition";
  const host = `${service}.${region}.amazonaws.com`;
  const endpoint = `https://${host}/`;
  const amzTarget = `RekognitionService.${action}`;
  const body = JSON.stringify(payload);

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);

  const payloadHash = await sha256Hex(body);
  const canonicalHeaders =
    `content-type:application/x-amz-json-1.1\n` +
    `host:${host}\n` +
    `x-amz-date:${amzDate}\n` +
    `x-amz-target:${amzTarget}\n`;
  const signedHeaders = "content-type;host;x-amz-date;x-amz-target";

  const canonicalRequest = [
    "POST",
    "/",
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = await getAwsSignatureKey(
    secretAccessKey,
    dateStamp,
    region,
    service,
  );
  const signature = toHex(await hmacSha256(signingKey, stringToSign));

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-amz-json-1.1",
      "X-Amz-Date": amzDate,
      "X-Amz-Target": amzTarget,
      Authorization: authorization,
    },
    body,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const rawType = typeof data.__type === "string" ? data.__type : "";
    const errorType = rawType.split("#").pop() || rawType;
    const errorMessage =
      data.message ||
      data.Message ||
      `AWS Rekognition ${action} failed (${res.status}).`;
    return { ok: false, errorType, errorMessage, data };
  }
  return { ok: true, data };
}

async function listIndexedPhotoIds(collectionId: string): Promise<Set<string>> {
  const indexed = new Set<string>();
  let nextToken: string | undefined;

  do {
    const res = await callAwsRekognition("ListFaces", {
      CollectionId: collectionId,
      MaxResults: 1000,
      ...(nextToken ? { NextToken: nextToken } : {}),
    });
    if (!res.ok) break;
    const faces = Array.isArray(res.data?.Faces) ? res.data.Faces : [];
    for (const f of faces) {
      if (typeof f?.ExternalImageId === "string" && f.ExternalImageId) {
        indexed.add(f.ExternalImageId);
      }
    }
    nextToken =
      typeof res.data?.NextToken === "string" ? res.data.NextToken : undefined;
  } while (nextToken);

  return indexed;
}

async function fetchDriveThumbBytes(
  fileId: string,
  driveApiKey?: string,
): Promise<Uint8Array | null> {
  const urls = [
    `https://lh3.googleusercontent.com/d/${fileId}=s1024`,
    `https://drive.google.com/thumbnail?id=${fileId}&sz=w1024`,
    ...(driveApiKey
      ? [
          `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true&key=${encodeURIComponent(driveApiKey)}`,
        ]
      : []),
  ];

  for (const url of urls) {
    try {
      const res = await fetch(url);
      const ct = res.headers.get("content-type") ?? "";
      if (res.ok && ct.startsWith("image/")) {
        const buf = await res.arrayBuffer();
        if (buf.byteLength > 0 && buf.byteLength <= 4.8 * 1024 * 1024) {
          return new Uint8Array(buf);
        }
      }
    } catch {
      // Try next URL
    }
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const galleryId = String(body?.gallery_id ?? "").trim();
    const action = String(body?.action ?? "index");

    if (!galleryId) {
      return new Response(
        JSON.stringify({ error: "gallery_id is required." }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const collectionId = `gallery-${galleryId}`;

    if (action === "delete_collection") {
      const delRes = await callAwsRekognition("DeleteCollection", {
        CollectionId: collectionId,
      });
      if (!delRes.ok && delRes.errorType !== "ResourceNotFoundException") {
        throw new Error(delRes.errorMessage);
      }
      return new Response(
        JSON.stringify({ ok: true, collectionId, deleted: true }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Ensure Rekognition collection exists
    const createRes = await callAwsRekognition("CreateCollection", {
      CollectionId: collectionId,
    });
    if (
      !createRes.ok &&
      createRes.errorType !== "ResourceAlreadyExistsException"
    ) {
      throw new Error(createRes.errorMessage);
    }

    const photos: Array<{ id: string }> = Array.isArray(body?.photos)
      ? body.photos
          .map((p: unknown) => ({
            id: String((p as Record<string, unknown>)?.id ?? "").trim(),
          }))
          .filter((p: { id: string }) => Boolean(p.id))
      : [];

    const existingExternalIds = await listIndexedPhotoIds(collectionId);
    const driveApiKey = Deno.env.get("GOOGLE_DRIVE_API_KEY");

    const faceBoxesByPhoto: Record<
      string,
      Array<{
        Left: number;
        Top: number;
        Width: number;
        Height: number;
        faceId?: string;
      }>
    > = {};

    let newlyIndexedCount = 0;
    let totalIndexedFaces = 0;
    const errors: string[] = [];

    for (const photo of photos) {
      if (existingExternalIds.has(photo.id)) {
        continue;
      }
      const bytes = await fetchDriveThumbBytes(photo.id, driveApiKey);
      if (!bytes) {
        errors.push(`Skipped ${photo.id}: unable to fetch Drive image.`);
        continue;
      }

      const idxRes = await callAwsRekognition("IndexFaces", {
        CollectionId: collectionId,
        ExternalImageId: photo.id.replace(/[^a-zA-Z0-9_.\-:]/g, "_").slice(0, 128),
        Image: { Bytes: uint8ToBase64(bytes) },
        DetectionAttributes: ["DEFAULT"],
        QualityFilter: "AUTO",
        MaxFaces: 25,
      });

      if (!idxRes.ok) {
        errors.push(`${photo.id}: ${idxRes.errorMessage}`);
        continue;
      }

      newlyIndexedCount += 1;
      const faceRecords = Array.isArray(idxRes.data?.FaceRecords)
        ? idxRes.data.FaceRecords
        : [];

      const boxes: Array<{
        Left: number;
        Top: number;
        Width: number;
        Height: number;
        faceId?: string;
      }> = [];

      for (const rec of faceRecords) {
        const bb = rec?.Face?.BoundingBox;
        if (
          bb &&
          typeof bb.Left === "number" &&
          typeof bb.Top === "number" &&
          typeof bb.Width === "number" &&
          typeof bb.Height === "number"
        ) {
          boxes.push({
            Left: bb.Left,
            Top: bb.Top,
            Width: bb.Width,
            Height: bb.Height,
            faceId:
              typeof rec?.Face?.FaceId === "string"
                ? rec.Face.FaceId
                : undefined,
          });
        }
      }

      totalIndexedFaces += boxes.length;
      faceBoxesByPhoto[photo.id] = boxes;
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (supabaseUrl && serviceRoleKey) {
      const supabase = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      await supabase
        .from("client_galleries")
        .update({
          face_indexed_at: new Date().toISOString(),
        })
        .eq("id", galleryId);
    }

    return new Response(
      JSON.stringify({
        ok: true,
        collectionId,
        newlyIndexedCount,
        totalIndexedFaces,
        faceBoxesByPhoto,
        errors,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : "Unknown Rekognition error.",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
