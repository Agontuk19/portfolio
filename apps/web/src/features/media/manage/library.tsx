"use client";

import Link from "next/link";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { Field } from "@/components/desk/field";
import { PILL, QUIET } from "@/components/desk/pills";
import { ArrowUpRightIcon } from "@/components/icons";
import { NOT_SENT, type SaveOutcome } from "@/lib/api/save-result";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";
import { deleteFile, describeImage } from "./actions";
import type { LibraryPage, MediaFile } from "./data";
import { describeUse } from "./usage";

const isImage = (file: MediaFile) => file.width !== null;

function factsOf(file: MediaFile): string {
  const size = formatBytes(file.byte_size);
  return isImage(file) ? `${String(file.width)} × ${String(file.height)}, ${size}` : size;
}

/** The whole file: an image without any cut, or the name of a document. */
function Picture({ file, className }: Readonly<{ file: MediaFile; className: string }>) {
  if (!isImage(file)) {
    return (
      <span
        className={cn(
          "bg-fog text-steel grid place-items-center p-5 text-center font-semibold wrap-anywhere",
          className,
        )}
      >
        {file.file_name}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- served by this site as it is
    <img
      src={file.url}
      alt={file.alt_text}
      loading="lazy"
      className={cn("bg-fog object-contain", className)}
    />
  );
}

/** Everything about one file. Its state starts over for each file, through its key. */
function Details({ file, onClose }: Readonly<{ file: MediaFile; onClose: () => void }>) {
  const [altText, setAltText] = useState(file.alt_text);
  const [problem, setProblem] = useState("");
  const [isAsking, setIsAsking] = useState(false);
  const [isPending, startTransition] = useTransition();
  const isUsed = file.used_by.length > 0;

  function run(change: () => Promise<SaveOutcome>) {
    startTransition(async () => {
      const result = await change().catch(() => NOT_SENT);
      if (result.ok) onClose();
      else setProblem(result.message);
    });
  }

  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-8">
      <Picture
        file={file}
        className="max-h-[38svh] min-h-32 w-full rounded-[18px] md:max-h-[60svh] md:self-center"
      />
      <div className="field-light flex min-w-0 flex-col">
        <h2 id="file-title" className="text-2xl font-extrabold tracking-[-0.02em] text-pretty">
          {isUsed ? "Used by" : "Not used"}
        </h2>
        {isUsed ? (
          <ul className="mt-1 text-lg wrap-anywhere">
            {file.used_by.map((name, index) => (
              <li key={`${String(index)}${name}`}>{name}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-lg text-pretty">Nothing on the site needs this file.</p>
        )}
        <p className="text-slate mt-2">{factsOf(file)}</p>
        {isImage(file) ? (
          <div className="mt-5">
            <Field
              label="Description, for visitors who cannot see it"
              rows={2}
              maxLength={300}
              value={altText}
              onChange={(text) => {
                setAltText(text.replace(/\n/g, " "));
              }}
            />
          </div>
        ) : (
          <a href={file.url} target="_blank" rel="noopener" className={cn(QUIET, "mt-3 py-2")}>
            Open the document
            <ArrowUpRightIcon />
          </a>
        )}
        {problem && (
          <p role="alert" className="text-destructive mt-3 font-medium text-pretty">
            {problem}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 md:mt-auto md:pt-6">
          {isAsking ? (
            <>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  run(() => deleteFile(file.id));
                }}
                className={cn(PILL, "bg-destructive text-white")}
              >
                {isPending ? "Deleting…" : "Delete for good"}
              </button>
              <button
                type="button"
                className={QUIET}
                onClick={() => {
                  setIsAsking(false);
                }}
              >
                Keep it
              </button>
            </>
          ) : (
            <>
              {isImage(file) && (
                <button
                  type="button"
                  disabled={isPending || altText === file.alt_text}
                  onClick={() => {
                    run(() => describeImage(file.id, altText));
                  }}
                  className={cn(PILL, "bg-navy hover:bg-navy-glow text-white")}
                >
                  {isPending ? "Saving…" : "Save description"}
                </button>
              )}
              {!isUsed && (
                <button
                  type="button"
                  className={QUIET}
                  onClick={() => {
                    setIsAsking(true);
                  }}
                >
                  Delete
                </button>
              )}
              <button type="button" className={QUIET} onClick={onClose}>
                Close
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function PageLink({ page, children }: Readonly<{ page: number; children: ReactNode }>) {
  return (
    <Link
      href={`/admin/images?page=${String(page)}`}
      prefetch={false}
      className={cn(QUIET, "flex items-center")}
    >
      {children}
    </Link>
  );
}

/** Every stored image and document, whole, with what uses it. */
export function Library({ items, total, page, pages }: LibraryPage) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = items.find(({ id }) => id === openId);
  return (
    <main className="mx-auto max-w-[1320px] px-5 pt-8 md:px-10 md:pt-12 lg:pb-20 xl:px-14">
      <header className="animate-rise flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h1 className="text-[2.5rem] leading-none font-extrabold tracking-[-0.04em] md:text-6xl lg:text-7xl">
          Images
        </h1>
        <p className="text-slate text-lg">{total === 1 ? "1 file" : `${String(total)} files`}</p>
      </header>
      {total === 0 && (
        <p className="border-steel/60 text-slate mt-9 rounded-[24px] border border-dashed p-7 text-pretty">
          No images yet. Add one as a project’s cover or as a photo of an event.
        </p>
      )}
      <ul className="mt-7 grid grid-cols-2 gap-x-4 gap-y-7 md:mt-10 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4">
        {items.map((file, index) => (
          <li
            key={file.id}
            className="animate-rise min-w-0"
            style={{ animationDelay: `${String(Math.min(index, 8) * 50)}ms` }}
          >
            <button
              type="button"
              onClick={() => {
                setOpenId(file.id);
                dialog.current?.showModal();
              }}
              className="group block w-full text-left"
            >
              <Picture
                file={file}
                className="aspect-[3/2] w-full rounded-[20px] transition-[scale] duration-500 ease-out motion-safe:group-hover:scale-[1.025]"
              />
              <span
                className={cn(
                  "mt-3 block leading-snug font-semibold wrap-anywhere",
                  file.used_by.length === 0 && "text-steel",
                )}
              >
                {describeUse(file.used_by)}
              </span>
              <span className="text-slate mt-0.5 block text-[0.9375rem]">{factsOf(file)}</span>
            </button>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-9 flex items-center justify-center gap-6">
          {page > 1 && <PageLink page={page - 1}>Newer</PageLink>}
          <span className="text-slate tabular-nums">
            {page} of {pages}
          </span>
          {page < pages && <PageLink page={page + 1}>Older</PageLink>}
        </nav>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="file-title"
        onClose={() => {
          setOpenId(null);
        }}
        className="bg-cream text-ink backdrop:bg-navy/70 m-auto w-[min(980px,calc(100vw-24px))] rounded-[26px] p-5 md:p-8"
      >
        {open && <Details key={open.id} file={open} onClose={() => dialog.current?.close()} />}
      </dialog>
    </main>
  );
}
