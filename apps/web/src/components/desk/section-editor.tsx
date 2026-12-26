"use client";

import { useState, type ReactNode } from "react";
import type { SaveFailure } from "@/lib/api/save-result";
import { cn } from "@/lib/utils";
import { PILL } from "./pills";
import { Scaled } from "./scaled";
import { SaveState } from "./save-state";
import { ViewSwitch } from "./view-switch";

type SectionEditorProps = Readonly<{
  title: string;
  isChanged: boolean;
  isPending: boolean;
  notice: string;
  failure: SaveFailure | null;
  onSave: () => void;
  children: ReactNode;
  /** The section as visitors get it. */
  preview: ReactNode;
  /** The ground that the section has on the site. */
  previewClassName?: string;
}>;

/**
 * Edits one whole section of the home page beside the dashboard's menu. On large screens the
 * preview is the desktop page, made smaller. Below that, it takes the form's place.
 */
export function SectionEditor({
  title,
  isChanged,
  isPending,
  notice,
  failure,
  onSave,
  children,
  preview,
  previewClassName,
}: SectionEditorProps) {
  const [isPreviewing, setIsPreviewing] = useState(false);
  return (
    <main className="field-light mx-auto max-w-[1480px] px-5 pb-10 [--switch-text:#fff] [--switch:var(--color-navy)] md:px-10 lg:pb-20 xl:px-14">
      <header className="bg-cream sticky top-0 z-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pt-5 pb-3 md:pt-8 lg:pt-12 lg:pb-5">
        <h1 className="animate-rise text-[2.5rem] leading-none font-extrabold tracking-[-0.04em] md:text-6xl lg:text-7xl">
          {title}
        </h1>
        <div className="flex items-center gap-5">
          <span className="text-slate max-sm:hidden">
            <SaveState isChanged={isChanged} />
          </span>
          <button
            type="button"
            disabled={isPending || !isChanged}
            onClick={onSave}
            className={cn(PILL, "bg-navy hover:bg-navy-glow min-h-13 px-7 text-white")}
          >
            {isPending ? "Saving…" : "Save changes"}
          </button>
        </div>
        <ViewSwitch isPreviewing={isPreviewing} onChange={setIsPreviewing} className="xl:hidden" />
        <div aria-live="polite" className="basis-full empty:hidden">
          {failure ? (
            <p className="text-destructive font-medium">{failure.message}</p>
          ) : (
            notice && <p className="text-slate font-medium">{notice}</p>
          )}
        </div>
      </header>
      <div className="mt-4 xl:grid xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:items-start xl:gap-10">
        <div className={cn("animate-rise xl:block", isPreviewing && "hidden")}>{children}</div>
        <section
          aria-label="Preview"
          className={cn(
            "ring-edge overflow-hidden rounded-[26px] ring-1 ring-inset xl:sticky xl:top-[140px] xl:block xl:max-h-[calc(100vh-170px)] xl:overflow-y-auto",
            !isPreviewing && "hidden",
            previewClassName,
          )}
        >
          {/* Links in a preview lead nowhere yet, so nothing in it can be used. */}
          <div inert className="[&_.flow-in]:[animation:none]">
            <Scaled className="lg:[--scale:0.6] xl:[--scale:0.5]">
              <div className="px-5 py-9 md:p-9 lg:p-14">{preview}</div>
            </Scaled>
          </div>
        </section>
      </div>
    </main>
  );
}
