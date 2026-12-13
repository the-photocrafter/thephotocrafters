import { Play } from "lucide-react";
import type { HighlightVideoItem } from "@/data/cocoonPackages";

interface HighlightVideosProps {
  videos: HighlightVideoItem[];
  channelUrl?: string;
  eyebrow?: string;
  heading?: string;
  subheading?: string;
}

export function HighlightVideos({
  videos,
  channelUrl = "https://www.youtube.com/@the.photocrafter",
  eyebrow = "Highlight films",
  heading = "Stories in motion.",
  subheading = "Handcrafted milestone films, reels, and celebration highlights from our YouTube channel.",
}: HighlightVideosProps) {
  return (
    <section
      id="films"
      className="bg-[#eef2ef]/60 py-16 sm:py-24 lg:py-32"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-medium uppercase tracking-[0.22em] text-[#5f7367]">
            {eyebrow}
          </span>
          <h2 className="mt-3 font-display text-3xl font-semibold text-[#2c3530] sm:mt-4 sm:text-4xl lg:text-5xl">
            {heading}
          </h2>
          <p className="mt-3 text-sm text-[#2c3530]/70 sm:mt-4 sm:text-base">{subheading}</p>
        </div>

        {/* Mobile (< md): Compact YouTube App-Style Vertical List */}
        <div className="mt-8 flex flex-col gap-3.5 md:hidden">
          {videos.map((video) => (
            <a
              key={`mobile-${video.id}`}
              href={video.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3.5 rounded-2xl border border-[#3f5246]/12 bg-white p-2.5 shadow-xs transition-all active:scale-[0.99]"
            >
              <div className="relative aspect-video w-36 shrink-0 overflow-hidden rounded-xl bg-[#eef2ef] sm:w-40">
                {video.thumbnail && (
                  <img
                    src={video.thumbnail}
                    alt={video.title}
                    className="h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                )}
                <div className="absolute inset-0 bg-black/20" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="grid h-8 w-8 place-items-center rounded-full border border-white/30 bg-white/25 text-white backdrop-blur-sm">
                    <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                  </span>
                </div>
                <span className="absolute right-1.5 bottom-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {video.duration}
                </span>
              </div>

              <div className="min-w-0 flex-1 py-0.5">
                <span className="inline-block rounded-full bg-[#eef2ef] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#5f7367]">
                  {video.category}
                </span>
                <h3 className="mt-1.5 line-clamp-2 font-display text-sm font-medium leading-snug text-[#2c3530]">
                  {video.title}
                </h3>
                <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#3f5246]">
                  Watch on YouTube <span aria-hidden="true">→</span>
                </span>
              </div>
            </a>
          ))}
        </div>

        {/* Desktop (md+): 3-Column Grid */}
        <div className="mt-14 hidden grid-cols-1 gap-6 md:grid md:grid-cols-3">
          {videos.map((video) => (
            <a
              key={video.id}
              href={video.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col overflow-hidden rounded-3xl border border-[#3f5246]/12 bg-white shadow-sm transition-all hover:-translate-y-1 hover:shadow-xl"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-[#eef2ef]">
                {video.thumbnail && (
                  <img
                    src={video.thumbnail}
                    alt={video.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                    decoding="async"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent transition-opacity group-hover:from-black/65" />

                {/* Translucent Play icon */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="grid h-14 w-14 place-items-center rounded-full border border-white/30 bg-white/25 text-white backdrop-blur-md transition-transform duration-300 group-hover:scale-110 group-hover:bg-[#3f5246]/85">
                    <Play className="ml-0.5 h-6 w-6 fill-current" />
                  </span>
                </div>

                {/* Duration badge */}
                <span className="absolute right-3 bottom-3 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white backdrop-blur-sm">
                  {video.duration}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <span className="inline-block rounded-full bg-[#eef2ef] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5f7367]">
                    {video.category}
                  </span>
                  <h3 className="mt-2.5 font-display text-base font-semibold leading-snug text-[#2c3530] group-hover:text-[#3f5246]">
                    {video.title}
                  </h3>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#3f5246]">
                  Watch on YouTube <span aria-hidden="true">→</span>
                </span>
              </div>
            </a>
          ))}
        </div>

        <div className="mt-12 text-center">
          <a
            href={channelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-2xl bg-[#3f5246] px-7 py-4 text-sm font-semibold text-white shadow-lg shadow-[#3f5246]/20 transition-transform hover:scale-[1.02]"
          >
            Watch More Films on YouTube →
          </a>
        </div>
      </div>
    </section>
  );
}
