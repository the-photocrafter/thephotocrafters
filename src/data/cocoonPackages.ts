import { cocoonByCategory } from "./cocoonAssets";

export type PackageTabId =
  | "Maternity"
  | "Newborn"
  | "Baptism"
  | "Holy Communion"
  | "Birthday"
  | "Milestone Combos";

export interface CocoonPackageCard {
  name: string;
  price: string;
  badge?: string;
  featured?: boolean;
  coverage: string[];
  deliverables: string[];
  complimentary: string[];
  footerNote?: string;
}

export interface PackageTabConfig {
  id: PackageTabId;
  label: string;
  badge?: string;
  subtitle: string;
  packages: CocoonPackageCard[];
}

const MATERNITY_NOTE =
  "Client-preferred outfits • Studio/resort location rentals & outstation travel extra as per chosen venue.";
const NEWBORN_NOTE =
  "Theme & prop rentals (and studio floor rental if applicable) billed at actuals.";

export const COCOON_PACKAGE_TABS: PackageTabConfig[] = [
  {
    id: "Maternity",
    label: "Maternity",
    subtitle: "Graceful maternity portraits capturing the anticipation before baby arrives.",
    packages: [
      {
        name: "Essential",
        price: "₹11,600",
        coverage: ["1 Photography"],
        deliverables: ["30 Edited Photos"],
        complimentary: ["1 Photo Frame"],
        footerNote: MATERNITY_NOTE,
      },
      {
        name: "Photo & Film",
        price: "₹19,200",
        badge: "Popular",
        featured: true,
        coverage: ["1 Photography", "1 Videography"],
        deliverables: ["30 Edited Photos", "1 Reel"],
        complimentary: ["2 Photo Frames"],
        footerNote: MATERNITY_NOTE,
      },
      {
        name: "Album Edition",
        price: "₹21,000",
        coverage: ["1 Photography"],
        deliverables: ["30 Edited Photos", "18×12 60-Page Premium Album"],
        complimentary: ["2 A4 Photo Frames", "1 Wall Calendar"],
        footerNote: MATERNITY_NOTE,
      },
    ],
  },
  {
    id: "Newborn",
    label: "Newborn",
    subtitle: "Gentle, baby-led newborn sessions curated across 2 or 3 bespoke themes.",
    packages: [
      {
        name: "Essential (2 Themes)",
        price: "₹11,600",
        coverage: ["1 Photography", "2 Themes / Setups"],
        deliverables: ["30 Edited Photos"],
        complimentary: ["1 Photo Frame"],
        footerNote: NEWBORN_NOTE,
      },
      {
        name: "Classic (3 Themes)",
        price: "₹14,500",
        badge: "Popular",
        featured: true,
        coverage: ["1 Photography", "3 Themes / Setups"],
        deliverables: ["35–40 Edited Photos"],
        complimentary: ["2 Photo Frames", "1 Mini Book"],
        footerNote: NEWBORN_NOTE,
      },
      {
        name: "Photo & Film (3 Themes)",
        price: "₹19,200",
        coverage: ["1 Photography", "1 Videography", "3 Themes / Setups"],
        deliverables: ["35–40 Edited Photos", "1 Reel"],
        complimentary: ["2 Photo Frames"],
        footerNote: NEWBORN_NOTE,
      },
    ],
  },
  {
    id: "Baptism",
    label: "Baptism",
    subtitle: "Church ceremony & family celebration coverage with crisp keepsakes.",
    packages: [
      {
        name: "Essential",
        price: "₹23,500",
        coverage: ["1 Photography"],
        deliverables: ["60–80 Edited Photos", "Full Photos in USB"],
        complimentary: ["1 Photo Frame"],
      },
      {
        name: "Classic Album",
        price: "₹31,500",
        coverage: ["1 Photography"],
        deliverables: ["18×12 60-Page Premium Album", "60–80 Edited Photos"],
        complimentary: ["2 A4 Photo Frames", "1 Wall Calendar", "Digital Photo Gallery"],
      },
      {
        name: "Digital Plus",
        price: "₹36,000",
        badge: "Popular",
        featured: true,
        coverage: ["1 Photography", "1 Videography"],
        deliverables: [
          "60–80 Edited Photos",
          "3–5 Min Highlights Video",
          "1 Reel",
          "Full Photos in USB",
        ],
        complimentary: ["1 Photo Frame"],
      },
      {
        name: "Signature Complete",
        price: "₹47,500",
        badge: "Best Value",
        coverage: ["1 Photography", "1 Videography"],
        deliverables: [
          "18×12 60-Page Premium Album",
          "60–80 Edited Photos",
          "3–5 Min Highlights Video",
          "1 Reel",
        ],
        complimentary: [
          "Pre/Post-Baptism Baby Shoot",
          "1 Mini Book",
          "2 A4 Photo Frames",
          "1 Wall Calendar",
        ],
      },
    ],
  },
  {
    id: "Holy Communion",
    label: "Holy Communion",
    subtitle: "Timeless portraits, invitation card shoots & full sacrament coverage.",
    packages: [
      {
        name: "Essential",
        price: "₹23,500",
        coverage: ["1 Photography"],
        deliverables: ["60–80 Edited Photos", "Full Photos in USB"],
        complimentary: ["1 Photo Frame"],
      },
      {
        name: "Album & Card Shoot",
        price: "₹34,500",
        badge: "Popular",
        featured: true,
        coverage: ["1 Photography"],
        deliverables: ["18×12 60-Page Premium Album", "60–80 Edited Photos"],
        complimentary: [
          "Pre/Post-Communion Card & Portrait Shoot",
          "2 A4 Photo Frames",
          "1 Wall Calendar",
          "Digital Photo Gallery",
        ],
      },
      {
        name: "Signature Complete",
        price: "₹47,500",
        badge: "Best Value",
        coverage: ["1 Photography", "1 Videography"],
        deliverables: [
          "18×12 60-Page Premium Album",
          "60–80 Edited Photos",
          "3–5 Min Highlights Video",
          "1 Reel",
        ],
        complimentary: [
          "Pre/Post-Communion Card & Portrait Shoot",
          "1 Mini Book",
          "2 A4 Photo Frames",
          "1 Wall Calendar",
        ],
      },
    ],
  },
  {
    id: "Birthday",
    label: "Birthday",
    subtitle: "Vibrant first birthdays & milestone celebrations full of candid joy.",
    packages: [
      {
        name: "Party Essential",
        price: "₹11,600",
        coverage: ["1 Photography"],
        deliverables: ["60–80 Edited Photos"],
        complimentary: ["1 Photo Frame"],
      },
      {
        name: "Party Digital Plus",
        price: "₹19,200",
        badge: "Popular",
        featured: true,
        coverage: ["1 Photography", "1 Videography"],
        deliverables: ["60–80 Edited Photos", "1 Reel"],
        complimentary: ["2 Photo Frames"],
      },
      {
        name: "Party Album Edition",
        price: "₹28,000",
        badge: "Best Value",
        coverage: ["1 Photography", "1 Videography"],
        deliverables: ["18×12 60-Page Premium Album", "60–80 Edited Photos", "1 Reel"],
        complimentary: ["2 A4 Photo Frames", "1 Wall Calendar"],
      },
    ],
  },
  {
    id: "Milestone Combos",
    label: "Milestone Combos",
    badge: "Combined Albums",
    subtitle: "Bundle Maternity, Newborn & Baptism into one seamless Combined Story Album.",
    packages: [
      {
        name: "Maternity + Newborn Essential Duo",
        price: "₹20,200",
        coverage: ["Maternity Shoot", "Newborn Shoot (2 Themes)"],
        deliverables: ["30 Edited Photos per session"],
        complimentary: ["2 Photo Frames"],
        footerNote: "Maternity venue/outstation travel & Newborn theme rentals extra.",
      },
      {
        name: "Maternity + Newborn Combined Album",
        price: "₹29,000",
        badge: "Popular Combo",
        featured: true,
        coverage: ["Maternity Shoot", "Newborn Shoot (3 Themes)"],
        deliverables: ["1 Combined 18×12 60-Page Premium Album uniting both sessions"],
        complimentary: ["2 A4 Photo Frames", "1 Wall Calendar"],
        footerNote: "Venue/theme rentals extra.",
      },
      {
        name: "3-Milestone Photo & Combined Album",
        price: "₹45,000",
        coverage: [
          "Maternity Shoot",
          "Newborn Shoot (3 Themes)",
          "Baptism Photography",
        ],
        deliverables: [
          "1 Combined 18×12 60-Page Heirloom Album uniting all three milestones",
        ],
        complimentary: ["2 A4 Photo Frames", "1 Wall Calendar"],
        footerNote: "Maternity/Newborn venue & prop rentals extra.",
      },
      {
        name: "3-Milestone Full Signature Journey",
        price: "₹58,000",
        badge: "Best Value",
        coverage: [
          "Maternity Shoot",
          "Newborn Shoot (3 Themes)",
          "Baptism Photography",
          "Baptism Videography",
        ],
        deliverables: [
          "3–5 Min Highlights + 1 Baptism Reel",
          "1 Combined 18×12 60-Page Heirloom Album",
        ],
        complimentary: ["1 Mini Book", "2 A4 Photo Frames", "1 Wall Calendar"],
        footerNote: "Maternity/Newborn venue & prop rentals extra.",
      },
    ],
  },
];

export interface HighlightVideoItem {
  id: string;
  title: string;
  category: string;
  duration: string;
  youtubeUrl: string;
  thumbnail: string;
}

// Paste individual YouTube video URLs here as new films are published
export const COCOON_HIGHLIGHT_VIDEOS: HighlightVideoItem[] = [
  {
    id: "maternity-film",
    title: "Golden Hour Maternity Story",
    category: "Maternity Film",
    duration: "02:45",
    youtubeUrl: "https://www.youtube.com/@the.photocrafter",
    thumbnail: cocoonByCategory.Maternity[0]?.img ?? "",
  },
  {
    id: "newborn-film",
    title: "Tiny Toes & First Dreams",
    category: "Newborn Reel",
    duration: "01:30",
    youtubeUrl: "https://www.youtube.com/@the.photocrafter",
    thumbnail: cocoonByCategory.Newborn[0]?.img ?? "",
  },
  {
    id: "baptism-film",
    title: "Grace & Blessings — Baptism Highlights",
    category: "Baptism Highlights",
    duration: "04:15",
    youtubeUrl: "https://www.youtube.com/@the.photocrafter",
    thumbnail: cocoonByCategory.Baptism[0]?.img ?? "",
  },
  {
    id: "birthday-film",
    title: "First Birthday Joy & Family Moments",
    category: "Birthday Highlights",
    duration: "03:20",
    youtubeUrl: "https://www.youtube.com/@the.photocrafter",
    thumbnail: cocoonByCategory.Birthday[0]?.img ?? "",
  },
];

export interface MilestoneFaqItem {
  question: string;
  answer: string;
}

export const COCOON_FAQS: MilestoneFaqItem[] = [
  {
    question: "Which weeks are best for a Maternity photoshoot?",
    answer:
      "The ideal window for a maternity session is between 28 and 34 weeks of pregnancy. During these weeks, your baby bump is beautifully rounded while you are still comfortable moving, posing, and enjoying an outdoor or studio session.",
  },
  {
    question: "When should we schedule our Newborn shoot?",
    answer:
      "We recommend photographing newborns within 5 to 14 days of birth, when babies sleep deeply and naturally curl into cozy themed setups. If your little one is already 3 to 6 weeks old, we happily adapt with comfortable wrapped and family lifestyle portraits.",
  },
  {
    question: "How do outfits, studio floors, and prop rentals work?",
    answer:
      "For Maternity sessions, clients wear their preferred outfits, and any chosen studio or resort location rentals plus outstation travel are billed as per venue. For Newborn sessions, curated theme & prop rentals (and studio floor rental if applicable) are billed at actuals.",
  },
  {
    question: "What is the timeline for edited photos and album drafts?",
    answer:
      "You receive a curated sneak peek within 48 hours and your full edited digital gallery within 10–14 working days. For 18×12 60-Page Premium Albums—including Combined Story Albums spanning Maternity, Newborn, and Baptism—the layout draft is shared within 2–3 weeks of photo selection for your approval before printing.",
  },
  {
    question: "Can we combine Maternity, Newborn, and Baptism into one album?",
    answer:
      "Yes! Our Milestone Combos and the Custom Package Calculator let you unite photos from multiple milestones into a single 18×12 60-Page Heirloom Album, keeping your family's early story in one cohesive book.",
  },
];
