/** Shown when part of a page could not load. The release smoke test looks for this text. */
export const UNAVAILABLE_TEXT = "Some content is temporarily unavailable. Please try again later.";

export function UnavailableNotice({ tone = "light" }: Readonly<{ tone?: "light" | "dark" }>) {
  return (
    <p
      role="status"
      className={
        tone === "dark"
          ? "border-line text-fog mx-auto my-6 max-w-[1340px] rounded-2xl border px-6 py-4"
          : "border-edge text-slate bg-paper mx-auto my-6 max-w-[1340px] rounded-2xl border px-6 py-4"
      }
    >
      {UNAVAILABLE_TEXT}
    </p>
  );
}
