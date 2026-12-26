/** Splits "Name: what it studies" so that the name can be set large. */
export function splitTitle(title: string): Readonly<{ name: string; topic: string | null }> {
  const at = title.indexOf(": ");
  if (at < 1) return { name: title, topic: null };
  return { name: title.slice(0, at), topic: title.slice(at + 2).trim() || null };
}

/** The title that `splitTitle` takes apart. */
export function joinTitle(name: string, topic: string): string {
  return [name.trim(), topic.trim()].filter(Boolean).join(": ");
}
