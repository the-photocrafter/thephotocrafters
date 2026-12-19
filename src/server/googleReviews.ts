import { createClient } from "@supabase/supabase-js";

/**
 * Expected Supabase table SQL:
 *
 * create table if not exists public.google_reviews (
 *   id text primary key,
 *   author_name text not null,
 *   rating integer not null default 5,
 *   text text not null,
 *   relative_time text,
 *   profile_photo_url text,
 *   author_uri text,
 *   published_at timestamptz not null default now(),
 *   updated_at timestamptz not null default now()
 * );
 * alter table public.google_reviews enable row level security;
 */

export interface CachedGoogleReview {
  id: string;
  author_name: string;
  rating: number;
  text: string;
  relative_time: string | null;
  profile_photo_url: string | null;
  author_uri: string | null;
  published_at: string;
}

interface PlacesApiV1Review {
  name?: string;
  rating?: number;
  relativePublishTimeDescription?: string;
  publishTime?: string;
  text?: { text?: string; languageCode?: string };
  originalText?: { text?: string; languageCode?: string };
  authorAttribution?: {
    displayName?: string;
    uri?: string;
    photoUri?: string;
  };
}

interface PlacesApiV1Response {
  rating?: number;
  userRatingCount?: number;
  reviews?: PlacesApiV1Review[];
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

function getServerEnv(name: string): string | undefined {
  if (typeof process !== "undefined" && process.env && process.env[name]) {
    return process.env[name];
  }
  return undefined;
}

function getOptionalSupabaseClient(requireServiceRole: boolean) {
  const url =
    getServerEnv("SUPABASE_URL") ??
    getServerEnv("VITE_SUPABASE_URL") ??
    getServerEnv("NEXT_PUBLIC_SUPABASE_URL");
  const key = requireServiceRole
    ? getServerEnv("SUPABASE_SERVICE_ROLE_KEY")
    : getServerEnv("SUPABASE_SERVICE_ROLE_KEY") ??
      getServerEnv("SUPABASE_ANON_KEY") ??
      getServerEnv("VITE_SUPABASE_ANON_KEY");

  if (!url || !key) return null;

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function isAuthorizedCronRequest(request?: Request): boolean {
  const secret = getServerEnv("CRON_SECRET")?.trim();
  if (!secret) return true;
  if (!request) return false;

  const authHeader = request.headers.get("authorization")?.trim() ?? "";
  const cronHeader = request.headers.get("x-cron-secret")?.trim() ?? "";
  return authHeader === `Bearer ${secret}` || cronHeader === secret;
}

export async function syncGoogleReviewsServer(request?: Request): Promise<{
  status: number;
  body: Record<string, unknown>;
}> {
  if (!isAuthorizedCronRequest(request)) {
    return {
      status: 401,
      body: { ok: false, error: "Unauthorized" },
    };
  }

  const apiKey = getServerEnv("GOOGLE_PLACES_API_KEY")?.trim();
  const placeId = getServerEnv("GOOGLE_PLACE_ID")?.trim();
  if (!apiKey || !placeId) {
    return {
      status: 503,
      body: {
        ok: false,
        error: "GOOGLE_PLACES_API_KEY or GOOGLE_PLACE_ID is not configured.",
      },
    };
  }

  const supabase = getOptionalSupabaseClient(true);
  if (!supabase) {
    return {
      status: 503,
      body: {
        ok: false,
        error: "Supabase service credentials are not configured.",
      },
    };
  }

  try {
    const endpoint = `https://places.googleapis.com/v1/places/${encodeURIComponent(
      placeId,
    )}?fields=reviews,rating,userRatingCount`;

    const response = await fetch(endpoint, {
      method: "GET",
      headers: {
        "X-Goog-Api-Key": apiKey,
      },
    });

    const payload = (await response.json()) as PlacesApiV1Response;
    if (!response.ok || payload.error) {
      return {
        status: response.status >= 400 ? response.status : 502,
        body: {
          ok: false,
          error:
            payload.error?.message ??
            `Google Places API returned HTTP ${response.status}.`,
        },
      };
    }

    const rawReviews = Array.isArray(payload.reviews) ? payload.reviews : [];
    const nowIso = new Date().toISOString();

    const mappedRows = rawReviews
      .map((rev, index) => {
        const text =
          rev.originalText?.text?.trim() || rev.text?.text?.trim() || "";
        if (!text) return null;

        const authorName =
          rev.authorAttribution?.displayName?.trim() || "Google Reviewer";
        const publishedAt =
          rev.publishTime && !Number.isNaN(Date.parse(rev.publishTime))
            ? new Date(rev.publishTime).toISOString()
            : nowIso;
        const id =
          rev.name?.trim() ||
          `${authorName.toLowerCase().replace(/\s+/g, "-")}:${publishedAt}:${index}`;
        const rating =
          typeof rev.rating === "number" && rev.rating >= 1 && rev.rating <= 5
            ? Math.round(rev.rating)
            : 5;

        return {
          id,
          author_name: authorName,
          rating,
          text,
          relative_time: rev.relativePublishTimeDescription?.trim() || null,
          profile_photo_url: rev.authorAttribution?.photoUri?.trim() || null,
          author_uri: rev.authorAttribution?.uri?.trim() || null,
          published_at: publishedAt,
          updated_at: nowIso,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    if (mappedRows.length > 0) {
      const { error } = await supabase
        .from("google_reviews")
        .upsert(mappedRows, { onConflict: "id" });

      if (error) {
        return {
          status: 500,
          body: { ok: false, error: error.message },
        };
      }
    }

    return {
      status: 200,
      body: {
        ok: true,
        synced: mappedRows.length,
        rating: payload.rating ?? null,
        userRatingCount: payload.userRatingCount ?? null,
      },
    };
  } catch (err) {
    return {
      status: 500,
      body: {
        ok: false,
        error:
          err instanceof Error ? err.message : "Failed to sync Google reviews.",
      },
    };
  }
}

export async function getCachedGoogleReviewsServer(): Promise<
  CachedGoogleReview[]
> {
  try {
    const supabase = getOptionalSupabaseClient(false);
    if (!supabase) return [];

    const { data, error } = await supabase
      .from("google_reviews")
      .select(
        "id, author_name, rating, text, relative_time, profile_photo_url, author_uri, published_at",
      )
      .order("published_at", { ascending: false })
      .limit(15);

    if (error || !Array.isArray(data)) {
      return [];
    }

    return data
      .filter(
        (row): row is CachedGoogleReview =>
          Boolean(row?.author_name?.trim()) && Boolean(row?.text?.trim()),
      )
      .map((row) => ({
        id: String(row.id),
        author_name: String(row.author_name),
        rating:
          typeof row.rating === "number" && row.rating >= 1 && row.rating <= 5
            ? Math.round(row.rating)
            : 5,
        text: String(row.text),
        relative_time: row.relative_time ? String(row.relative_time) : null,
        profile_photo_url: row.profile_photo_url
          ? String(row.profile_photo_url)
          : null,
        author_uri: row.author_uri ? String(row.author_uri) : null,
        published_at: String(row.published_at ?? ""),
      }));
  } catch {
    return [];
  }
}
