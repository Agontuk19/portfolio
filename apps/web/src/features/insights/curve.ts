/**
 * A smooth line through heights spread evenly over `width`. Between two points it never rises
 * above the higher or falls below the lower one, so it shows no visitors that never came.
 * (Monotone cubic interpolation, after Fritsch and Carlson.)
 */
export function curve(heights: readonly number[], width: number): string {
  const at = (index: number) => heights[index] ?? 0;
  const count = heights.length;
  if (count < 2) return `M0 ${String(at(0))}L${String(width)} ${String(at(0))}`;
  const step = width / (count - 1);
  const slope = (index: number) => (at(index + 1) - at(index)) / step;
  const tangents = heights.map((_, index) => {
    if (index === 0) return slope(0);
    if (index === count - 1) return slope(count - 2);
    const [before, after] = [slope(index - 1), slope(index)];
    // The harmonic mean keeps the line within its points. At a peak or valley it is level.
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  const tangent = (index: number) => tangents[index] ?? 0;
  const text = (value: number) => value.toFixed(1);
  let path = `M0 ${text(at(0))}`;
  for (let index = 0; index < count - 1; index++) {
    const x = index * step;
    path += `C${text(x + step / 3)} ${text(at(index) + (tangent(index) * step) / 3)} ${text(x + (2 * step) / 3)} ${text(at(index + 1) - (tangent(index + 1) * step) / 3)} ${text(x + step)} ${text(at(index + 1))}`;
  }
  return path;
}
