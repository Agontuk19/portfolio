"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Handwriting } from "./handwriting";

// Something slow on the page must not keep the rest from being read.
const LONGEST_MS = 4000;
// Most pages arrive sooner, and then nothing is shown.
const PATIENCE_MS = 400;
const GIVE_UP_MS = 10_000;
// As long as `screen` in the styles needs to open.
const PARTING_MS = 1250;

/** The page a click leads to, or null if it does not leave the current one. */
export function destinationOf(event: MouseEvent, here: Location): string | null {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return null;
  }
  const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!(link instanceof HTMLAnchorElement)) return null;
  if ((link.target && link.target !== "_self") || link.hasAttribute("download")) return null;
  // Files have an address of their own, but no page.
  if (link.origin !== here.origin || link.pathname.startsWith("/media/")) return null;
  return link.pathname === here.pathname ? null : link.pathname;
}

/** Sends the signature to its place in the menu, or lets it fade if that is out of sight. */
function land(signature: Element) {
  if (!(signature instanceof SVGElement)) return;
  // Whatever is not written yet is written now.
  for (const animation of signature.getAnimations({ subtree: true })) {
    if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
  }
  const from = signature.getBoundingClientRect();
  const to = document.querySelector("header [data-signature]")?.getBoundingClientRect();
  if (!to || to.width === 0 || to.bottom < 0 || from.width === 0) {
    signature.style.opacity = "0";
    return;
  }
  const move = `translate(${String(to.left - from.left)}px, ${String(to.top - from.top)}px)`;
  signature.style.transform = `${move} scale(${String(to.width / from.width)})`;
}

const EDGE = "M0 50C200 -8 400 -8 600 50S1000 108 1200 50";

/** One half of the screen. The two meet along a curve, which lights up before they part. */
function Half({ side }: Readonly<{ side: "top" | "bottom" }>) {
  return (
    <div className={`screen-${side} bg-navy absolute inset-x-0`}>
      <svg viewBox="0 0 1200 100" preserveAspectRatio="none" className="screen-edge">
        <path
          d={`${EDGE}V${side === "top" ? "-2" : "102"}H0Z`}
          className="fill-navy stroke-navy"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={EDGE}
          fill="none"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
          className="screen-line stroke-sand"
        />
      </svg>
    </div>
  );
}

/**
 * Covers the site while it opens, and later when the next page takes long. The page below is
 * complete from the start: without scripts the screen is not shown, and if they fail it leaves
 * by itself (see `screen` in the styles). A press or a key opens it at once.
 */
export function LoadingScreen() {
  const path = usePathname();
  const root = useRef<HTMLDivElement>(null);
  const [opening, setOpening] = useState<"opening" | "leaving" | "done">("opening");
  // The page that a visitor waits on. The wait is over once the address changes.
  const [waitingOn, setWaitingOn] = useState<string | null>(null);
  const state =
    opening !== "done"
      ? opening
      : waitingOn === null
        ? "gone"
        : waitingOn === path
          ? "waiting"
          : "leaving";

  useEffect(() => {
    const leave = () => {
      setOpening((now) => (now === "opening" ? "leaving" : now));
    };
    const loaded = new Promise<void>((resolve) => {
      if (document.readyState === "complete") resolve();
      else {
        window.addEventListener(
          "load",
          () => {
            resolve();
          },
          { once: true },
        );
      }
    });
    const signature = root.current?.querySelector("[data-handwriting]");
    const written = (signature?.getAnimations({ subtree: true }) ?? [])
      .filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime))
      .map((animation) => animation.finished);
    void Promise.allSettled([loaded, ...written]).then(leave);
    const limit = setTimeout(leave, Math.max(0, LONGEST_MS - performance.now()));
    window.addEventListener("pointerdown", leave, { once: true });
    window.addEventListener("keydown", leave, { once: true });
    return () => {
      clearTimeout(limit);
      window.removeEventListener("pointerdown", leave);
      window.removeEventListener("keydown", leave);
    };
  }, []);

  useLayoutEffect(() => {
    if (state !== "leaving") return;
    const signature = root.current?.querySelector<SVGElement>("[data-handwriting]");
    if (signature) land(signature);
    const timer = setTimeout(() => {
      setOpening("done");
      setWaitingOn(null);
      signature?.removeAttribute("style");
    }, PARTING_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [state]);

  useEffect(() => {
    let patience: ReturnType<typeof setTimeout> | undefined;
    let limit: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      clearTimeout(patience);
      clearTimeout(limit);
    };
    const onClick = (event: MouseEvent) => {
      if (!destinationOf(event, window.location)) return;
      stop();
      patience = setTimeout(() => {
        setWaitingOn(path);
      }, PATIENCE_MS);
      limit = setTimeout(() => {
        setWaitingOn(null);
      }, GIVE_UP_MS);
    };
    document.addEventListener("click", onClick, true);
    return () => {
      stop();
      document.removeEventListener("click", onClick, true);
    };
  }, [path]);

  return (
    <div
      ref={root}
      data-state={state}
      className="screen text-cream [--light:var(--color-sand)]"
      aria-hidden="true"
    >
      <Half side="bottom" />
      <Half side="top" />
      <div className="absolute inset-0 grid place-items-center">
        <Handwriting className="screen-signature w-[min(80vw,680px)]" />
      </div>
    </div>
  );
}
