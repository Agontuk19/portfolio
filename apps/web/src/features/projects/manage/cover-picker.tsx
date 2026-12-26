"use client";

import { useId, useRef, useState, ViewTransition } from "react";
import {
  readImage,
  UPLOAD_TYPES,
  uploadImage,
  uploadProblem,
  type StoredImage,
} from "@/components/desk/upload";
import { cn } from "@/lib/utils";
import { COVER, fitCover, type CoverFit } from "./cover-fit";

export type Cover = StoredImage;

type Candidate = Readonly<{ file: File; source: string; fit: CoverFit; size: string }>;

/** Nothing is uploaded until the owner accepts the cover. */
async function inspect(file: File): Promise<Candidate> {
  const { source, width, height } = await readImage(file);
  return {
    file,
    source,
    fit: fitCover(width, height),
    size: `${String(width)} × ${String(height)}`,
  };
}

function verdict({ cut, hidden, isSmall }: CoverFit): string {
  const share = `${String(Math.round(hidden * 100))}%`;
  const words = {
    none: "It fits exactly. Nothing is cut off.",
    sides: `Project cards cut off the left and right edges, ${share} of the image.`,
    ends: `Project cards cut off the top and bottom, ${share} of the image.`,
  }[cut];
  return isSmall ? `${words} It is small, so it may look blurry.` : words;
}

/** The whole image, with the parts a project card hides shaded. */
function WholeImage({ source, fit }: Readonly<{ source: string; fit: CoverFit }>) {
  const edge = `${String((fit.hidden / 2) * 100)}%`;
  const shade = "bg-navy/75 absolute";
  return (
    <div className="relative mx-auto w-fit overflow-hidden rounded-[12px]">
      {/* eslint-disable-next-line @next/next/no-img-element -- a local file, not yet stored */}
      <img src={source} alt="" className="block max-h-[190px] max-w-full md:max-h-[300px]" />
      {fit.cut === "sides" && (
        <>
          <span className={cn(shade, "inset-y-0 left-0")} style={{ width: edge }} />
          <span className={cn(shade, "inset-y-0 right-0")} style={{ width: edge }} />
        </>
      )}
      {fit.cut === "ends" && (
        <>
          <span className={cn(shade, "inset-x-0 top-0")} style={{ height: edge }} />
          <span className={cn(shade, "inset-x-0 bottom-0")} style={{ height: edge }} />
        </>
      )}
    </div>
  );
}

export function CoverPicker({
  cover,
  transitionName,
  onChange,
}: Readonly<{
  cover: Cover | null;
  /** The gallery gives the same name to the cover it shows, so that one grows into the other. */
  transitionName: string;
  onChange: (cover: Cover | null) => void;
}>) {
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [altText, setAltText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const dialog = useRef<HTMLDialogElement>(null);

  async function choose(file: File | undefined) {
    if (!file) return;
    const reason = uploadProblem(file);
    setProblem(reason);
    if (reason) return;
    try {
      setCandidate(await inspect(file));
      if (!dialog.current?.open) dialog.current?.showModal();
    } catch {
      setProblem("That image could not be opened. It may be damaged.");
    }
  }

  async function accept() {
    if (!candidate) return;
    setIsUploading(true);
    setProblem(null);
    const result = await uploadImage(candidate.file, altText);
    setIsUploading(false);
    if (typeof result === "string") {
      setProblem(result);
      return;
    }
    onChange(result);
    dialog.current?.close();
  }

  const quiet = "min-h-11 font-semibold underline underline-offset-4 hover:no-underline";
  return (
    <div data-pull>
      <p className="text-mist font-medium">Cover</p>
      <div className="bg-navy-raised mt-2 rounded-[22px] p-3">
        {cover ? (
          <ViewTransition name={transitionName} share="cover" default="none">
            {/* eslint-disable-next-line @next/next/no-img-element -- served by this site as it is */}
            <img
              src={cover.url}
              alt={cover.alt_text}
              className="bg-navy-glow aspect-[318/150] w-full rounded-[14px] object-contain"
            />
          </ViewTransition>
        ) : (
          <p className="text-fog px-2 py-5 text-pretty">
            Best size: {COVER.width} × {COVER.height} pixels, or larger in the same shape. You will
            see how it fits before it is added.
          </p>
        )}
        <div className="mt-2 flex gap-6 px-2 text-white">
          <label
            htmlFor={inputId}
            className={cn(
              quiet,
              "has-focus-visible:outline-sand flex cursor-pointer items-center has-focus-visible:outline-3",
            )}
          >
            {cover ? "Try another cover" : "Choose a cover"}
            <input
              ref={input}
              id={inputId}
              type="file"
              accept={UPLOAD_TYPES.join(",")}
              className="sr-only"
              onChange={(event) => {
                void choose(event.target.files?.[0]);
                // Lets the same file be chosen again.
                event.target.value = "";
              }}
            />
          </label>
          {cover && (
            <button
              type="button"
              className={quiet}
              onClick={() => {
                onChange(null);
              }}
            >
              Remove
            </button>
          )}
        </div>
      </div>
      {!candidate && problem && (
        <p role="alert" className="text-sand mt-2 font-medium">
          {problem}
        </p>
      )}

      <dialog
        ref={dialog}
        aria-labelledby={`${inputId}-title`}
        onClose={() => {
          setCandidate(null);
          setProblem(null);
        }}
        className="bg-cream text-ink backdrop:bg-navy/70 m-auto w-[min(960px,calc(100vw-24px))] rounded-[26px] p-5 md:p-8"
      >
        {candidate && (
          <>
            <h2 id={`${inputId}-title`} className="text-3xl font-extrabold tracking-[-0.02em]">
              How this cover fits
            </h2>
            <p className="text-slate mt-2 text-lg text-pretty" role="status">
              {verdict(candidate.fit)}
            </p>
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              <figure>
                <WholeImage source={candidate.source} fit={candidate.fit} />
                <figcaption className="text-slate mt-2">
                  The whole image, {candidate.size}. The project’s own page shows all of it.
                </figcaption>
              </figure>
              <figure>
                {/* eslint-disable-next-line @next/next/no-img-element -- a local file */}
                <img
                  src={candidate.source}
                  alt=""
                  className="aspect-[318/150] w-full rounded-[18px] object-cover"
                />
                <figcaption className="text-slate mt-2">On a project card</figcaption>
              </figure>
            </div>
            <label className="text-slate mt-6 block font-medium">
              Describe the image, for visitors who cannot see it
              <input
                value={altText}
                maxLength={300}
                onChange={(event) => {
                  setAltText(event.target.value);
                }}
                className="border-chip-edge bg-paper text-ink mt-1.5 block h-12 w-full rounded-[12px] border px-4"
              />
            </label>
            {problem && (
              <p role="alert" className="text-destructive mt-3 font-medium">
                {problem}
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <button
                type="button"
                disabled={isUploading}
                onClick={() => {
                  void accept();
                }}
                className="bg-navy hover:bg-navy-glow min-h-12 rounded-full px-7 font-semibold text-white transition-colors disabled:opacity-60"
              >
                {isUploading ? "Adding…" : "Use this cover"}
              </button>
              <button type="button" className={quiet} onClick={() => input.current?.click()}>
                Choose another
              </button>
              <button type="button" className={quiet} onClick={() => dialog.current?.close()}>
                Cancel
              </button>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
