export type Facet = Readonly<{ title: string | null; text: string }>;
export type AboutParts = Readonly<{
  lead: string;
  facets: readonly Facet[];
  belief: string | null;
}>;

const HEADING = /^#{1,6}\s+(.+)/;

/**
 * Splits the about text into the parts the layout gives a place to: the first paragraph
 * leads, each later paragraph becomes a facet named by the heading above it, and the
 * closing quote becomes the signature line.
 */
export function aboutParts(markdown: string): AboutParts {
  const blocks = markdown
    // A heading may sit directly on top of its paragraph.
    .replace(/^(#{1,6}\s.+)$/gm, "$1\n")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);
  let lead = "";
  let title: string | null = null;
  const facets: Facet[] = [];
  const quotes: string[] = [];
  for (const block of blocks) {
    const heading = HEADING.exec(block)?.[1];
    if (heading) {
      title = heading;
    } else if (block.startsWith(">")) {
      quotes.push(block.replace(/^>\s?/gm, ""));
    } else if (!lead && !title) {
      lead = block;
    } else {
      facets.push({ title, text: block });
      title = null;
    }
  }
  return { lead, facets, belief: quotes.join(" ").trim() || null };
}

/**
 * Keeps a text one part: a blank line, a heading or a quote mark would each start another.
 */
function asOneBlock(text: string): string {
  return text
    .replace(/^[ \t]*(?:(?:>|#{1,6}(?=\s))[ \t]*)+/gm, "")
    .trim()
    .replace(/\n\s*\n/g, "\n");
}

/** The about text made of the given parts, which `aboutParts` reads back. */
export function aboutMarkdown({ lead, facets, belief }: AboutParts): string {
  return [
    asOneBlock(lead),
    ...facets.flatMap(({ title, text }) => [
      title?.trim() ? `### ${title.trim().replace(/\s+/g, " ")}` : "",
      asOneBlock(text),
    ]),
    asOneBlock(belief ?? "")
      .split("\n")
      .filter(Boolean)
      .map((line) => `> ${line}`)
      .join("\n"),
  ]
    .filter(Boolean)
    .join("\n\n");
}
