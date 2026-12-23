const encoder = new TextEncoder();

function getEnv(name: string): string | undefined {
  if (typeof process !== "undefined" && process.env && process.env[name]) {
    return process.env[name];
  }
  return undefined;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256Hex(message: string | Uint8Array): Promise<string> {
  const bytes =
    typeof message === "string" ? encoder.encode(message) : message;
  const hash = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return toHex(hash);
}

async function hmacSha256(
  key: ArrayBuffer | Uint8Array,
  message: string,
): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key as BufferSource,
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

export async function callAwsRekognition(
  action: string,
  payload: Record<string, unknown>,
): Promise<{
  ok: boolean;
  status: number;
  data: Record<string, unknown>;
  errorType?: string;
  errorMessage?: string;
}> {
  const accessKeyId = getEnv("AWS_ACCESS_KEY_ID");
  const secretAccessKey = getEnv("AWS_SECRET_ACCESS_KEY");
  const region = getEnv("AWS_REGION") || "ap-south-1";

  if (!accessKeyId || !secretAccessKey) {
    return {
      ok: false,
      status: 500,
      data: {},
      errorType: "MissingCredentials",
      errorMessage:
        "Missing AWS_ACCESS_KEY_ID or AWS_SECRET_ACCESS_KEY on server.",
    };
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

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const rawType = typeof data.__type === "string" ? data.__type : "";
    const errorType = rawType.split("#").pop() || rawType;
    const errorMessage =
      (typeof data.message === "string" && data.message) ||
      (typeof data.Message === "string" && data.Message) ||
      `AWS Rekognition ${action} failed (${res.status}).`;
    return {
      ok: false,
      status: res.status,
      data,
      errorType,
      errorMessage,
    };
  }

  return { ok: true, status: res.status, data };
}

export async function deleteAwsRekognitionCollection(
  galleryId: string,
): Promise<{ deleted: boolean; warning?: string }> {
  const collectionId = `gallery-${galleryId}`;
  const res = await callAwsRekognition("DeleteCollection", {
    CollectionId: collectionId,
  });

  if (res.ok || res.errorType === "ResourceNotFoundException") {
    return { deleted: true };
  }
  return {
    deleted: false,
    warning: res.errorMessage,
  };
}
