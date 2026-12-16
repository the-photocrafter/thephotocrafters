import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Header, Packages, Builder, Footer } from "./index";

const WEDDING_PACKAGE_FAQS = [
  {
    question: "How many hours are covered for wedding photography and pre-wedding events?",
    answer:
      "Core events such as the Wedding Day and Engagement include 8-hour coverage per session, while Haldi, Mehendi, Pre-Wedding, and Post-Wedding shoots include 4-hour coverage.",
  },
  {
    question: "How much time should we schedule for bridal and couple portraits on the wedding day?",
    answer:
      "We recommend allocating 45 to 60 minutes for relaxed bridal and wedding-day couple portraits—ideally during Golden Hour before sunset—so our candid and traditional crews capture unhurried portraits alongside ceremony coverage.",
  },
  {
    question: "What deliverables are included in custom and standard wedding packages?",
    answer:
      "Packages can be tailored with 80-page heirloom albums, 3–5 minute cinematic highlight films, full-length event videos, social reels, 20–30 next-day edited photos per event, an online digital photo gallery, USB delivery, and complimentary frames, mini albums, and wall calendars when a main album is included.",
  },
  {
    question: "Do you cover both sides of the wedding and travel across South India?",
    answer:
      "Yes. You can book Single Side or Both Sides coverage across Alappuzha, Kochi, and all of Kerala, as well as Chennai, Bangalore, Hyderabad, and Mumbai, using either our four standard collections or the 60-second custom quote builder.",
  },
];

const packagesFaqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: WEDDING_PACKAGE_FAQS.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: faq.answer,
    },
  })),
};

export const Route = createFileRoute("/packages")({
  head: () => ({
    meta: [
      {
        title:
          "Wedding Photography Packages in Kerala & India | Custom Quote – The Photocrafters",
      },
      {
        name: "description",
        content:
          "Explore transparent wedding photography & videography packages in Kerala and across India, or build your custom wedding quote online in 60 seconds.",
      },
      {
        property: "og:title",
        content:
          "Wedding Photography Packages in Kerala & India | Custom Quote – The Photocrafters",
      },
      {
        property: "og:description",
        content:
          "Explore transparent wedding photography & videography packages in Kerala and across India, or build your custom wedding quote online in 60 seconds.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.photocrafters.in/packages" },
      {
        property: "og:image",
        content: "https://www.photocrafters.in/og-weddings.jpg",
      },
      {
        property: "og:image:secure_url",
        content: "https://www.photocrafters.in/og-weddings.jpg",
      },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        name: "twitter:title",
        content:
          "Wedding Photography Packages in Kerala & India | Custom Quote – The Photocrafters",
      },
      {
        name: "twitter:description",
        content:
          "Explore transparent wedding photography & videography packages in Kerala and across India, or build your custom wedding quote online in 60 seconds.",
      },
      {
        name: "twitter:image",
        content: "https://www.photocrafters.in/og-weddings.jpg",
      },
    ],
    links: [
      { rel: "canonical", href: "https://www.photocrafters.in/packages" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(packagesFaqSchema),
      },
    ],
  }),
  component: PackagesPage,
});

function WeddingPackageFaqs() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faqs" className="bg-[color:var(--olive-tint)]/35 py-20 sm:py-24">
      <div className="mx-auto max-w-4xl px-6">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-medium uppercase tracking-[0.22em] text-[color:var(--olive)]">
            Package details
          </span>
          <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">
            Wedding package FAQs
          </h2>
          <p className="mt-3 text-sm text-foreground/65 sm:text-base">
            Quick answers on shooting hours, bridal portrait timelines, and custom deliverables.
          </p>
        </div>
        <div className="mt-10 space-y-3">
          {WEDDING_PACKAGE_FAQS.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={faq.question}
                className="overflow-hidden rounded-3xl border border-[color:var(--olive)]/12 bg-white"
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-5 text-left"
                >
                  <span className="font-display text-base font-semibold sm:text-lg">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[color:var(--olive)] transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-[color:var(--olive)]/10 px-6 pt-4 pb-6 text-sm leading-relaxed text-foreground/75">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function PackagesPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <main className="pt-6">
        <Packages />
        <Builder />
        <WeddingPackageFaqs />
      </main>
      <Footer />
    </div>
  );
}
