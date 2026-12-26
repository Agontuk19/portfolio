import type { SVGProps } from "react";

type IconProps = Readonly<{ className?: string }>;

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} satisfies SVGProps<SVGPathElement>;

/** Follows a link's text. Decorative: the text says where the link goes. */
export function ArrowIcon({ className = "ml-2 inline-block size-4 align-[-2px]" }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <path d="M2 8h11M9 4l4 4-4 4" strokeWidth="1.8" {...stroke} />
    </svg>
  );
}

const CATEGORY_PATHS = [
  "M5 6h22v14H14l-6 5v-5H5z M10 12h12M10 16h8",
  "M12 5a4 4 0 0 0-7 3 4 4 0 0 0-1 7 4 4 0 0 0 5 6 3 3 0 0 0 3 1V5zM20 5a4 4 0 0 1 7 3 4 4 0 0 1 1 7 4 4 0 0 1-5 6 3 3 0 0 1-3 1V5z",
  "M9 7L3 13l6 6M23 7l6 6-6 6M18 4l-4 18",
  "M4 6h24v20H4z M4 12h24M8 9h.01M12 9h.01 M13 17l-3 2.5 3 2.5M19 17l3 2.5-3 2.5",
  "M20 4a6 6 0 0 0-6 8L5 21l4 4 9-9a6 6 0 0 0 8-6l-4 4-3-1-1-3z",
] as const;

/** A decorative mark for a skill category, chosen by position: conversation, mind, code,
 * browser, tool. */
export function CategoryIcon({
  index,
  className = "size-[34px] shrink-0",
}: IconProps & { index: number }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d={CATEGORY_PATHS[index % CATEGORY_PATHS.length]} strokeWidth="2" {...stroke} />
    </svg>
  );
}

/** Marks a link that opens a document in a new tab. */
export function ArrowUpRightIcon({
  className = "ml-2 inline-block size-4 align-[-2px]",
}: IconProps) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <path d="M4.5 11.5l7-7M6 4.5h5.5V10" strokeWidth="1.8" {...stroke} />
    </svg>
  );
}

/** Tiles, for the dashboard's overview. */
export function OverviewIcon({ className = "size-6" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M4 5.5h9v6H4zM17 5.5h3v6h-3zM4 15.5h4v3H4zM12 15.5h8v3h-8z"
        strokeWidth="2"
        {...stroke}
      />
    </svg>
  );
}
