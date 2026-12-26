import { cn } from "@/lib/utils";

/** A soft light under the mouse, inside a `group/stage` that `useLean` follows. */
export function PointerLight({ tone = "dark" }: Readonly<{ tone?: "light" | "dark" }>) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-data-near/stage:opacity-100",
        tone === "dark"
          ? "bg-[radial-gradient(420px_circle_at_calc(var(--px)*100%)_calc(var(--py)*100%),rgb(255_255_255/0.16),transparent_70%)]"
          : "bg-[radial-gradient(360px_circle_at_calc(var(--px)*100%)_calc(var(--py)*100%),rgb(255_255_255/0.75),transparent_70%)]",
      )}
      aria-hidden="true"
    />
  );
}
