import { createFileRoute, useLoaderData } from "@tanstack/react-router";
import { getPublicGallery } from "@/lib/galleryServerFns";
import { buildClientGalleryHead, ClientGalleryView } from "@/routes/g.$slug";

export const Route = createFileRoute("/gallery/$slug")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { mode?: string; guest?: string } => ({
    mode: typeof search.mode === "string" ? search.mode : undefined,
    guest: typeof search.guest === "string" ? search.guest : undefined,
  }),
  loaderDeps: ({ search }) => ({
    guest: search.guest,
  }),
  loader: async ({ params, deps }) => {
    return await getPublicGallery({
      data: { slug: params.slug, guestId: deps.guest },
    });
  },
  head: ({ loaderData, params }) =>
    buildClientGalleryHead({ loaderData, params, basePath: "gallery" }),
  component: GuestGalleryRoutePage,
});

function GuestGalleryRoutePage() {
  const { slug } = Route.useParams();
  const { mode, guest } = Route.useSearch();
  const initialData = useLoaderData({ from: "/gallery/$slug" });

  return (
    <ClientGalleryView
      slug={slug}
      mode={mode}
      guestId={guest}
      initialData={initialData}
    />
  );
}
