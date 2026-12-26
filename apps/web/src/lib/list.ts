/** The list with one entry changed. */
export function replaceAt<T>(list: readonly T[], index: number, part: Partial<T>): T[] {
  return list.map((item, at) => (at === index ? { ...item, ...part } : item));
}

export function removeAt<T>(list: readonly T[], index: number): T[] {
  return list.filter((_, at) => at !== index);
}

/** The list with one entry in another place. */
export function moveTo<T>(list: readonly T[], from: number, to: number): T[] {
  const rest = removeAt(list, from);
  return [...rest.slice(0, to), ...list.slice(from, from + 1), ...rest.slice(to)];
}
