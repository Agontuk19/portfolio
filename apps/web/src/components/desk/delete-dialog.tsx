import { useTransition, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { PILL, QUIET } from "./pills";

/** Asks before something is gone for good. Open it with `showModal()` on the ref. */
export function DeleteDialog({
  ref,
  name,
  note,
  onDelete,
}: Readonly<{
  ref: RefObject<HTMLDialogElement | null>;
  name: string;
  note: string;
  onDelete: () => Promise<void>;
}>) {
  const [isPending, startTransition] = useTransition();
  return (
    <dialog
      ref={ref}
      aria-labelledby="delete-title"
      className="bg-cream text-ink backdrop:bg-navy/70 m-auto w-[min(460px,calc(100vw-32px))] rounded-[26px] p-7"
    >
      <h2 id="delete-title" className="text-2xl font-extrabold tracking-[-0.02em]">
        Delete “{name}”?
      </h2>
      <p className="text-slate mt-2 text-lg">{note}</p>
      <div className="mt-6 flex items-center gap-6">
        <button
          type="button"
          disabled={isPending}
          onClick={() => {
            startTransition(async () => {
              await onDelete();
              ref.current?.close();
            });
          }}
          className={cn(PILL, "bg-destructive text-white")}
        >
          Delete for good
        </button>
        <button type="button" onClick={() => ref.current?.close()} className={QUIET}>
          Keep it
        </button>
      </div>
    </dialog>
  );
}
