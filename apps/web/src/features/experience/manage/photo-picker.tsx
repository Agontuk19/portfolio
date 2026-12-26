"use client";

import { useId, useRef, useState } from "react";
import { PILL, QUIET } from "@/components/desk/pills";
import {
  readImage,
  UPLOAD_TYPES,
  uploadImage,
  uploadProblem,
  type StoredImage,
} from "@/components/desk/upload";
import { removeAt } from "@/lib/list";
import { cn } from "@/lib/utils";

const MAX_PHOTOS = 6;

/** The photos of an event. The first one is on its tile. */
export function PhotoPicker({
  photos,
  onChange,
}: Readonly<{
  photos: readonly StoredImage[];
  onChange: (photos: readonly StoredImage[]) => void;
}>) {
  const [candidate, setCandidate] = useState<Readonly<{ file: File; source: string }> | null>(null);
  const [altText, setAltText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  async function choose(file: File | undefined) {
    if (!file) return;
    const reason = uploadProblem(file);
    setProblem(reason);
    if (reason) return;
    try {
      const { source } = await readImage(file);
      setCandidate({ file, source });
      setAltText("");
      dialog.current?.showModal();
    } catch {
      setProblem("That image could not be opened. It may be damaged.");
    }
  }

  async function accept() {
    if (!candidate) return;
    setIsUploading(true);
    const result = await uploadImage(candidate.file, altText);
    setIsUploading(false);
    if (typeof result === "string") {
      setProblem(result);
      return;
    }
    // The same file is stored once, so it can come back as a photo that is here already.
    onChange([...photos.filter((photo) => photo.id !== result.id), result]);
    dialog.current?.close();
  }

  return (
    <div>
      <p className="text-mist font-medium">Photos</p>
      <ul className="mt-2 grid grid-cols-3 gap-2">
        {photos.map((photo, index) => (
          <li key={photo.id} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- served by this site as it is */}
            <img
              src={photo.url}
              alt={photo.alt_text}
              className="bg-navy aspect-[3/2] w-full rounded-[12px] object-cover"
            />
            <button
              type="button"
              aria-label={`Remove photo: ${photo.alt_text || String(index + 1)}`}
              onClick={() => {
                onChange(removeAt(photos, index));
              }}
              className="bg-navy/80 hover:bg-navy absolute top-1 right-1 grid size-9 place-items-center rounded-full text-white"
            >
              <svg viewBox="0 0 16 16" className="size-3.5 stroke-current" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </li>
        ))}
        {photos.length < MAX_PHOTOS && (
          <li>
            <label className="border-rule hover:border-mist has-focus-visible:outline-sand text-mist grid aspect-[3/2] cursor-pointer place-items-center rounded-[12px] border border-dashed text-center font-semibold transition-colors duration-300 hover:text-white has-focus-visible:outline-3">
              Add photo
              <input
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
          </li>
        )}
      </ul>
      {!candidate && problem && (
        <p role="alert" className="text-sand mt-2 font-medium">
          {problem}
        </p>
      )}
      <dialog
        ref={dialog}
        aria-labelledby={id}
        onClose={() => {
          setCandidate(null);
          setProblem(null);
        }}
        className="bg-cream text-ink backdrop:bg-navy/70 m-auto w-[min(560px,calc(100vw-24px))] rounded-[26px] p-5 md:p-7"
      >
        {candidate && (
          <>
            <h2 id={id} className="text-2xl font-extrabold tracking-[-0.02em]">
              Add this photo
            </h2>
            {/* eslint-disable-next-line @next/next/no-img-element -- a local file, not yet stored */}
            <img
              src={candidate.source}
              alt=""
              className="bg-fog mt-4 max-h-[46vh] w-full rounded-[16px] object-contain"
            />
            <label className="text-slate mt-5 block font-medium">
              Describe the photo, for visitors who cannot see it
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
            <div className="mt-6 flex items-center gap-6">
              <button
                type="button"
                disabled={isUploading}
                onClick={() => {
                  void accept();
                }}
                className={cn(PILL, "bg-navy hover:bg-navy-glow min-h-12 px-7 text-white")}
              >
                {isUploading ? "Adding…" : "Add photo"}
              </button>
              <button type="button" className={QUIET} onClick={() => dialog.current?.close()}>
                Cancel
              </button>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
