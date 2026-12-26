/** The shape of a cover on the site, in pixels. Every project card uses it. */
export const COVER = { width: 954, height: 450 } as const;

const SHAPE = COVER.width / COVER.height;
// Less than this is a rounding difference, not something anyone sees.
const NEGLIGIBLE = 0.01;

export type CoverFit = Readonly<{
  /** Which edges a project card cuts off. */
  cut: "none" | "sides" | "ends";
  /** The share of the image that a card hides, from 0 to 1. */
  hidden: number;
  /** Whether the image has too few pixels to look sharp. */
  isSmall: boolean;
}>;

export function fitCover(width: number, height: number): CoverFit {
  const shape = width / height;
  const hidden = shape > SHAPE ? 1 - SHAPE / shape : 1 - shape / SHAPE;
  const shownWidth = shape > SHAPE ? height * SHAPE : width;
  return {
    cut: hidden < NEGLIGIBLE ? "none" : shape > SHAPE ? "sides" : "ends",
    hidden: hidden < NEGLIGIBLE ? 0 : hidden,
    isSmall: shownWidth < COVER.width * (1 - NEGLIGIBLE),
  };
}
