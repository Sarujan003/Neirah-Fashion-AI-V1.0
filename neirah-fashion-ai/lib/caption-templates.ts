export const captionTemplates = [
  { id: "product_spotlight", label: "Product spotlight", guidance: "Focus on the product's visible qualities and make it the hero." },
  { id: "new_arrival", label: "New arrival", guidance: "Present it as a fresh arrival without inventing dates or scarcity." },
  { id: "festive_collection", label: "Festive collection", guidance: "Use a warm celebratory tone suitable for a festive collection, without naming an unprovided festival." },
  { id: "special_offer", label: "Special offer", guidance: "Mention a promotion only if an actual offer is explicitly included in the product description; never invent a discount." },
  { id: "minimal_elegant", label: "Minimal & elegant", guidance: "Use refined, concise language with a premium fashion tone." },
] as const;

export type CaptionTemplateId = (typeof captionTemplates)[number]["id"];

export function isCaptionTemplateId(value: unknown): value is CaptionTemplateId {
  return typeof value === "string" && captionTemplates.some((template) => template.id === value);
}
