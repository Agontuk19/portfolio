import type { ReactNode } from "react";

/** Says that there are unsaved changes, or else shows the given state. */
export function SaveState({
  isChanged,
  children,
}: Readonly<{ isChanged: boolean; children?: ReactNode }>) {
  if (!isChanged) return children;
  return (
    <span className="animate-rise inline-flex items-center gap-2 whitespace-nowrap">
      <span
        className="animate-twinkle size-2 rounded-full bg-(--field-accent)"
        aria-hidden="true"
      />
      Unsaved changes
    </span>
  );
}
