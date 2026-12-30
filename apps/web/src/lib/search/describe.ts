/** Long enough for a full sentence or two, and about what search results show. */
const LONGEST = 200;

/** Markdown as one line of plain text. */
function plain(markdown: string): string {
  return markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^[ \t]*(?:#{1,6}|>|[-*+])[ \t]+/gm, "")
    .replace(/[*`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Ends at a whole word, so that a search result never breaks one. */
function shorten(text: string): string {
  if (text.length <= LONGEST) return text;
  const cut = text.slice(0, LONGEST);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:.]+$/, "")}…`;
}

/**
 * Who the owner is, for search engines: the introduction from the profile, led by the name so
 * that the sentence stands on its own. The headline takes its place when there is none.
 */
export function describeOwner(
  profile: Readonly<{
    display_name: string;
    headline: string;
    home_intro_markdown: string | null;
  }>,
): string {
  const text = plain(profile.home_intro_markdown ?? "") || profile.headline;
  return shorten(text.includes(profile.display_name) ? text : `${profile.display_name}: ${text}`);
}

/**
 * The shorter name people search for: a name of three or more words without its first, as in
 * "Example Ada Lovelace", known as "Ada Lovelace".
 */
export function shortName(name: string): string | undefined {
  const words = name.trim().split(/\s+/);
  return words.length > 2 ? words.slice(1).join(" ") : undefined;
}
