/** "Used by Mars Rover and 2 more", or that nothing uses it. */
export function describeUse(names: readonly string[]): string {
  const [first, second] = names;
  if (first === undefined) return "Not used";
  if (second === undefined) return `Used by ${first}`;
  if (names.length === 2) return `Used by ${first} and ${second}`;
  return `Used by ${first} and ${String(names.length - 1)} more`;
}
