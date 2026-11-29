type XWebIntentOptions = { caption: string; hashtags: string[]; website?: string | null };

export function buildXWebIntentUrl({ caption, hashtags, website }: XWebIntentOptions) {
  const intent = new URL("https://twitter.com/intent/tweet");
  const text = caption.trim();
  if (text) intent.searchParams.set("text", text);
  const tags = hashtags.map((tag) => tag.trim().replace(/^#+/, "")).filter(Boolean);
  if (tags.length) intent.searchParams.set("hashtags", tags.join(","));
  if (website?.trim()) {
    try {
      const parsed = new URL(website.trim());
      if (parsed.protocol === "https:" || parsed.protocol === "http:") intent.searchParams.set("url", parsed.toString());
    } catch { /* Ignore an invalid optional website. */ }
  }
  return intent.toString();
}
