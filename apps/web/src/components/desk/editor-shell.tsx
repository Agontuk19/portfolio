"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { LiquidEdge } from "@/components/liquid-edge";
import { Signature } from "@/components/signature";
import type { SaveFailure } from "@/lib/api/save-result";
import { cn } from "@/lib/utils";
import { SaveState } from "./save-state";
import { confirmLeaving } from "./unsaved";
import { ViewSwitch } from "./view-switch";

type EditorShellProps = Readonly<{
  title: string;
  back: Readonly<{ href: string; label: string }>;
  /** Shown while nothing is unsaved. */
  status?: ReactNode;
  isChanged: boolean;
  notice: string;
  failure: SaveFailure | null;
  /** The save buttons. */
  actions: ReactNode;
  children: ReactNode;
  preview: ReactNode;
}>;

/** The full-screen editor of one entry: the form on navy, what visitors get on cream. */
export function EditorShell({
  title,
  back,
  status,
  isChanged,
  notice,
  failure,
  actions,
  children,
  preview,
}: EditorShellProps) {
  const [isPreviewing, setIsPreviewing] = useState(false);
  return (
    <div className="field-dark bg-navy min-h-screen text-white [--switch-text:var(--color-ink)] [--switch:var(--color-cream)]">
      <header className="bg-navy sticky top-0 z-20 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-3.5 md:px-10 lg:px-12 lg:py-4">
        <Link
          href={back.href}
          prefetch={false}
          onNavigate={confirmLeaving}
          className="flex items-center gap-6"
        >
          <Signature className="text-cream hidden w-32 sm:block" />
          <span className="text-mist hover:text-white">{back.label}</span>
        </Link>
        <div className="flex items-center gap-4">
          <span className="text-mist">
            <SaveState isChanged={isChanged}>{status}</SaveState>
          </span>
          {/* Within reach of the thumb on a phone or tablet. */}
          <div className="bg-navy-raised fixed inset-x-0 bottom-0 z-20 flex justify-center gap-3 rounded-t-[26px] px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] shadow-[0_-18px_40px_-20px_rgb(0_0_0/0.6)] *:min-h-13 *:max-w-[380px] *:flex-1 lg:static lg:bg-transparent lg:p-0 lg:shadow-none lg:*:min-h-11 lg:*:flex-none">
            {actions}
          </div>
        </div>
        <ViewSwitch isPreviewing={isPreviewing} onChange={setIsPreviewing} className="lg:hidden" />
        {/* In the header, so that it is seen however far down the form the owner is. */}
        <div aria-live="polite" className="basis-full empty:hidden">
          {failure ? (
            <p className="text-sand font-medium">{failure.message}</p>
          ) : (
            notice && <p className="text-leaf">{notice}</p>
          )}
        </div>
      </header>

      <div data-liquid className="lg:grid lg:grid-cols-[minmax(380px,460px)_1fr] lg:gap-12">
        <main
          className={cn(
            "mx-auto max-w-[860px] px-5 pt-4 pb-36 md:px-10 md:pt-8 lg:mx-0 lg:block lg:max-w-none lg:pt-3 lg:pr-0 lg:pb-16 lg:pl-12",
            isPreviewing && "hidden",
          )}
        >
          <h1 className="animate-rise text-4xl font-extrabold tracking-[-0.04em] md:text-5xl">
            {title}
          </h1>
          {children}
        </main>

        <section
          aria-label="Preview"
          className={cn(
            "text-ink relative lg:sticky lg:top-[76px] lg:block lg:h-[calc(100vh-76px)]",
            !isPreviewing && "hidden",
          )}
        >
          <LiquidEdge
            side="right"
            rest={16}
            reach={30}
            pearl
            className="fill-navy inset-y-0 -left-px z-10 hidden h-full overflow-hidden lg:block"
          />
          <div className="bg-cream min-h-[calc(100vh-120px)] rounded-t-[36px] px-5 pt-8 pb-36 md:px-10 lg:ml-1.5 lg:h-full lg:min-h-0 lg:overflow-y-auto lg:rounded-none lg:rounded-tl-[90px] lg:pr-14 lg:pb-16 lg:pl-24">
            {preview}
          </div>
        </section>
      </div>
    </div>
  );
}
