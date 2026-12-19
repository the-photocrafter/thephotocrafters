import { createServerFn } from "@tanstack/react-start";

export interface CachedGoogleReviewItem {
  id: string;
  author_name: string;
  rating: number;
  text: string;
  relative_time: string | null;
  profile_photo_url: string | null;
  author_uri: string | null;
  published_at: string;
}

export const getCachedGoogleReviews = createServerFn({ method: "GET" }).handler(
  async (): Promise<CachedGoogleReviewItem[]> => {
    try {
      const { getCachedGoogleReviewsServer } = await import(
        "@/server/googleReviews"
      );
      return await getCachedGoogleReviewsServer();
    } catch {
      return [];
    }
  },
);
