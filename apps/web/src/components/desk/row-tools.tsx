const TOOL =
  "grid size-11 place-items-center rounded-full text-(--field-label) transition-colors duration-300 hover:bg-(--field-active) hover:text-(--field-text) disabled:opacity-30 disabled:hover:bg-transparent";

const PATHS = {
  up: "M8 13V3M4 7l4-4 4 4",
  down: "M8 3v10M4 9l4 4 4-4",
  remove: "M4 4l8 8M12 4l-8 8",
} as const;

/** Moves an entry of a list up or down, or removes it. `name` says which entry it is. */
export function RowTools({
  name,
  index,
  count,
  onMove,
  onRemove,
}: Readonly<{
  name: string;
  index: number;
  count: number;
  onMove: (to: number) => void;
  onRemove: () => void;
}>) {
  const tools = [
    {
      kind: "up",
      label: `Move ${name} up`,
      off: index === 0,
      act: () => {
        onMove(index - 1);
      },
    },
    {
      kind: "down",
      label: `Move ${name} down`,
      off: index === count - 1,
      act: () => {
        onMove(index + 1);
      },
    },
    { kind: "remove", label: `Remove ${name}`, off: false, act: onRemove },
  ] as const;
  return (
    <div className="flex shrink-0">
      {tools.map(({ kind, label, off, act }) => (
        <button
          key={kind}
          type="button"
          aria-label={label}
          title={label}
          disabled={off}
          onClick={act}
          className={TOOL}
        >
          <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
            <path
              d={PATHS[kind]}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      ))}
    </div>
  );
}
