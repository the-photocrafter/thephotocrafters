export type CocoonCategory =
  | "Maternity"
  | "Newborn"
  | "Baptism"
  | "Holy Communion"
  | "Birthday";

export interface CocoonGalleryItem {
  id: string;
  img: string;
  alt: string;
  category: CocoonCategory;
  aspect: string;
}

const rawModules = import.meta.glob<{ default: string } | string>(
  "/src/assets/cocoon/*.{webp,jpg,jpeg,png}",
  { eager: true },
);

function resolveUrl(mod: { default: string } | string): string {
  return typeof mod === "string" ? mod : mod.default;
}

function getFileName(path: string): string {
  const parts = path.split("/");
  return parts[parts.length - 1] ?? path;
}

function sortByName(entries: [string, { default: string } | string][]) {
  return [...entries].sort(([a], [b]) =>
    getFileName(a).localeCompare(getFileName(b), undefined, { numeric: true }),
  );
}

const sortedEntries = sortByName(Object.entries(rawModules));

const ALT_LABELS: Record<CocoonCategory, string> = {
  Maternity: "Maternity Photoshoot Portrait — Cocoon by The Crafters",
  Newborn: "Newborn Baby Theme Session — Cocoon by The Crafters",
  Baptism: "Baptism Ceremony Candid Moment — Cocoon by The Crafters",
  "Holy Communion": "First Holy Communion Portrait — Cocoon by The Crafters",
  Birthday: "Birthday Celebration Photography — Cocoon by The Crafters",
};

const CATEGORIES: { prefix: string; category: CocoonCategory }[] = [
  { prefix: "maternity-", category: "Maternity" },
  { prefix: "newborn-", category: "Newborn" },
  { prefix: "baptism-", category: "Baptism" },
  { prefix: "communion-", category: "Holy Communion" },
  { prefix: "birthday-", category: "Birthday" },
];

const heroEntry = sortedEntries.find(([path]) =>
  getFileName(path).toLowerCase().startsWith("hero-cocoon"),
);

export const heroCocoonImage: string = heroEntry ? resolveUrl(heroEntry[1]) : "";

export const cocoonByCategory: Record<CocoonCategory, CocoonGalleryItem[]> = {
  Maternity: [],
  Newborn: [],
  Baptism: [],
  "Holy Communion": [],
  Birthday: [],
};

for (const [path, mod] of sortedEntries) {
  const fileName = getFileName(path).toLowerCase();
  const matched = CATEGORIES.find((c) => fileName.startsWith(c.prefix));
  if (!matched) continue;

  const list = cocoonByCategory[matched.category];
  const index = list.length + 1;
  list.push({
    id: fileName.replace(/\.[^.]+$/, ""),
    img: resolveUrl(mod),
    alt: `${ALT_LABELS[matched.category]} #${index}`,
    category: matched.category,
    aspect: index % 2 === 1 ? "aspect-[3/4]" : "aspect-[4/3]",
  });
}

// Interleave round-robin across all 5 categories for the "All" tab
const categoryOrder: CocoonCategory[] = [
  "Maternity",
  "Newborn",
  "Baptism",
  "Holy Communion",
  "Birthday",
];

const maxLen = Math.max(
  ...categoryOrder.map((cat) => cocoonByCategory[cat].length),
  0,
);

export const cocoonInterleavedGallery: CocoonGalleryItem[] = [];
for (let i = 0; i < maxLen; i++) {
  for (const cat of categoryOrder) {
    const item = cocoonByCategory[cat][i];
    if (item) {
      cocoonInterleavedGallery.push(item);
    }
  }
}
