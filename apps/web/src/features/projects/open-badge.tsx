/** Follows the mouse over a project's picture. The picture's own link does the opening. */
export function OpenBadge() {
  return (
    <span
      className="bg-sand text-ink pointer-events-none absolute top-[calc(var(--py)*100%)] left-[calc(var(--px)*100%)] -translate-x-1/2 -translate-y-1/2 scale-50 rounded-full px-5 py-2.5 text-base font-semibold whitespace-nowrap opacity-0 shadow-lg transition-[scale,opacity] duration-200 ease-out group-data-near/stage:scale-100 group-data-near/stage:opacity-100"
      aria-hidden="true"
    >
      Open project
    </span>
  );
}
