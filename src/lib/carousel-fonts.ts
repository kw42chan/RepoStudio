import { z } from "zod";

export const FONT_IDS = ["epilogue", "inter", "lora", "jetbrains-mono", "noto-sans-tc", "noto-sans-hk", "noto-serif-tc", "noto-serif-hk"] as const;
export type BuiltInFontId = typeof FONT_IDS[number];
export const CAROUSEL_FONTS = [
  { id: "epilogue", name: "Epilogue", kind: "sans", cjk: false },
  { id: "inter", name: "Inter", kind: "sans", cjk: false },
  { id: "lora", name: "Lora", kind: "serif", cjk: false },
  { id: "jetbrains-mono", name: "JetBrains Mono", kind: "mono", cjk: false },
  { id: "noto-sans-tc", name: "Noto Sans TC", kind: "sans", cjk: true },
  { id: "noto-sans-hk", name: "Noto Sans HK", kind: "sans", cjk: true },
  { id: "noto-serif-tc", name: "Noto Serif TC", kind: "serif", cjk: true },
  { id: "noto-serif-hk", name: "Noto Serif HK", kind: "serif", cjk: true },
] as const;

export const CAROUSEL_SKIN_IDS = [
  "warm-field-guide",
  "editorial-spine",
  "swiss-minimal",
  "midnight-signal",
  "soft-editorial",
] as const;
export type CarouselSkinId = (typeof CAROUSEL_SKIN_IDS)[number];

export const CAROUSEL_SKINS: ReadonlyArray<{
  id: CarouselSkinId;
  name: string;
  tagline: string;
  bg: string;
  ink: string;
  accent: string;
}> = [
  {
    id: "editorial-spine",
    name: "Editorial Spine",
    tagline: "Right accent border, vertical @handle tab, solid highlight block & photo scrim",
    bg: "#121316",
    ink: "#FFFFFF",
    accent: "#E25319",
  },
  {
    id: "warm-field-guide",
    name: "Warm Field Guide",
    tagline: "Warm editorial paper, 6px left-bar cards, quiet header & hairline footer",
    bg: "#F3EFE6",
    ink: "#181715",
    accent: "#9C6526",
  },
  {
    id: "swiss-minimal",
    name: "Swiss Minimal",
    tagline: "Strict hairline grid rules, stark monochrome & sharp signal accent",
    bg: "#FAF9F6",
    ink: "#111111",
    accent: "#D9381E",
  },
  {
    id: "midnight-signal",
    name: "Midnight Signal",
    tagline: "Deep obsidian studio canvas, crisp 1px borders & high-contrast cards",
    bg: "#0E1117",
    ink: "#F4F5F7",
    accent: "#38BDF8",
  },
  {
    id: "soft-editorial",
    name: "Soft Editorial",
    tagline: "Matte gallery frame, generous whitespace & refined tonal elevation",
    bg: "#F6F3EE",
    ink: "#1E1C1A",
    accent: "#7C5A3C",
  },
];

export const brandDesignSchema = z.object({
  version: z.literal(1),
  skinId: z.enum(CAROUSEL_SKIN_IDS).optional(),
  heading: z.object({ fontId: z.enum(FONT_IDS), weight: z.union([z.literal(500),z.literal(600),z.literal(700),z.literal(800)]), sizeScale: z.number().min(.85).max(1.2) }).strict(),
  body: z.object({ fontId: z.enum(FONT_IDS), weight: z.union([z.literal(400),z.literal(500),z.literal(600)]), sizeScale: z.number().min(.9).max(1.15) }).strict(),
}).strict();
export type BrandDesignSettingsV1 = z.infer<typeof brandDesignSchema>;

export function normalizeBrandDesign(input: unknown, style = "sans"): BrandDesignSettingsV1 {
  const parsed = brandDesignSchema.safeParse(input);
  if (parsed.success) {
    const design=parsed.data;
    design.heading.weight=Math.min(design.heading.weight,Math.max(...resolveFont(design.heading.fontId).weights)) as typeof design.heading.weight;
    return design;
  }
  return { version: 1, heading: { fontId: style === "serif" ? "lora" : style === "mono" ? "jetbrains-mono" : "epilogue", weight: 700, sizeScale: 1 }, body: { fontId: "epilogue", weight: 500, sizeScale: 1 } };
}

export function resolveFont(fontId: BuiltInFontId) {
  const font = CAROUSEL_FONTS.find(f => f.id === fontId) ?? CAROUSEL_FONTS[0];
  const fallback = font.kind === "serif" ? 'var(--font-noto-serif-tc), "Noto Serif TC", serif' : 'var(--font-noto-sans-tc), "Noto Sans TC", sans-serif';
  return { ...font, css: `var(--font-${font.id}), ${fallback}`, weights: font.id === "lora" ? [400,500,600,700] : [400,500,600,700,800] };
}
