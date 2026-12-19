import { createFileRoute } from "@tanstack/react-router";

async function handleSyncReviews(request: Request): Promise<Response> {
  try {
    const { syncGoogleReviewsServer } = await import(
      "@/server/googleReviews"
    );
    const result = await syncGoogleReviewsServer(request);
    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : "Unexpected sync error.",
      }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
      },
    );
  }
}

export const Route = createFileRoute("/api/sync-reviews")({
  server: {
    handlers: {
      GET: ({ request }) => handleSyncReviews(request),
      POST: ({ request }) => handleSyncReviews(request),
    },
  },
});
