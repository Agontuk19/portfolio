import { cn } from "@/lib/utils";

/** Changes between writing and the preview where there is no room for both. */
export function ViewSwitch({
  isPreviewing,
  onChange,
  className,
}: Readonly<{
  isPreviewing: boolean;
  onChange: (isPreviewing: boolean) => void;
  className?: string;
}>) {
  return (
    <div
      className={cn(
        "flex basis-full rounded-full bg-(--field) p-1 ring-1 ring-(--field-edge) ring-inset",
        className,
      )}
      role="group"
      aria-label="View"
    >
      {[false, true].map((value) => (
        <button
          key={String(value)}
          type="button"
          aria-pressed={isPreviewing === value}
          onClick={() => {
            onChange(value);
            // Each side starts at its own top, wherever the other one was scrolled to.
            window.scrollTo({ top: 0, behavior: "instant" });
          }}
          className="min-h-10 flex-1 rounded-full font-semibold text-(--field-label) transition-colors duration-300 aria-pressed:bg-(--switch) aria-pressed:text-(--switch-text)"
        >
          {value ? "Preview" : "Write"}
        </button>
      ))}
    </div>
  );
}
