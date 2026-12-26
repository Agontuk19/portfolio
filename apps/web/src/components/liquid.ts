/** The shapes of the dashboard's living edges: plain functions, so that the server draws them too. */

/** How far an edge swells at a point, in pixels. Two slow waves that never quite repeat. */
export function swell(at: number, time: number): number {
  return Math.sin(at / 170 + time * 0.55) * 7 + Math.sin(at / 83 - time * 0.38) * 3;
}

/** A soft hill around `center`. */
export function hill(at: number, center: number, width: number): number {
  return Math.exp(-(((at - center) / width) ** 2));
}

/** A smooth line through heights sampled every `step` pixels, starting at zero. */
export function smooth(heights: readonly number[], step: number, flip: boolean): string {
  const point = (along: number, across: number) =>
    flip ? `${across.toFixed(1)} ${along.toFixed(1)}` : `${along.toFixed(1)} ${across.toFixed(1)}`;
  let path = `L${point(0, heights[0] ?? 0)}`;
  for (let i = 1; i < heights.length - 1; i++) {
    const [here = 0, next = 0] = [heights[i], heights[i + 1]];
    path += `Q${point(i * step, here)} ${point((i + 0.5) * step, (here + next) / 2)}`;
  }
  return `${path}L${point((heights.length - 1) * step, heights.at(-1) ?? 0)}`;
}

/** Moves a value towards its target like a weight on a spring. */
export class Spring {
  velocity = 0;
  constructor(
    public value: number,
    private readonly stiffness = 90,
    private readonly damping = 15,
  ) {}

  step(target: number, seconds: number): number {
    this.velocity +=
      ((target - this.value) * this.stiffness - this.velocity * this.damping) * seconds;
    this.value += this.velocity * seconds;
    return this.value;
  }
}

export function prefersStillness(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Calls `draw` for every frame with the time and the step since the last one, in seconds. With
 * reduced motion there is no loop: `draw` runs once now, and again whenever `redraw` is called.
 */
export function animate(draw: (time: number, step: number) => void) {
  if (prefersStillness()) {
    const redraw = () => {
      // Long enough for every spring to come to rest.
      for (let i = 0; i < 240; i++) draw(0, 1 / 60);
    };
    redraw();
    return { redraw, stop: () => undefined };
  }
  let last = performance.now();
  let frame = requestAnimationFrame(function tick(now) {
    // A tab that was in the background must not jump.
    draw(now / 1000, Math.min((now - last) / 1000, 1 / 30));
    last = now;
    frame = requestAnimationFrame(tick);
  });
  return {
    redraw: () => undefined,
    stop: () => {
      cancelAnimationFrame(frame);
    },
  };
}
