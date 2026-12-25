"use client";

import Link from "next/link";

/** Replaces a page whose main content failed. The header and footer stay. */
export default function PageError({ reset }: Readonly<{ error: Error; reset: () => void }>) {
  return (
    <div className="bg-navy text-white">
      <div className="mx-auto max-w-[1100px] px-[22px] pt-16 pb-24 lg:px-[50px]">
        <h1 className="text-5xl font-extrabold tracking-[-0.03em] lg:text-[4.25rem]">
          This page couldn’t load
        </h1>
        <p className="text-mist mt-5 max-w-[560px] text-xl leading-[1.45]">
          Part of the site is temporarily unavailable. Try again in a moment.
        </p>
        <div className="mt-9 flex flex-wrap items-center gap-8">
          <button
            type="button"
            onClick={reset}
            className="bg-sand text-ink hover:bg-cream inline-flex min-h-[52px] cursor-pointer items-center rounded-full px-[26px] text-lg font-semibold transition-colors"
          >
            Try again
          </button>
          <Link href="/" className="text-lg font-medium underline underline-offset-8">
            Go to the home page
          </Link>
        </div>
      </div>
    </div>
  );
}
