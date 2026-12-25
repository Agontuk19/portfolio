"use client";

import "./globals.css";

/** The last resort, when even the layout fails. It cannot rely on any data. */
export default function GlobalError({ reset }: Readonly<{ error: Error; reset: () => void }>) {
  return (
    <html lang="en">
      <body className="bg-navy min-h-screen font-sans text-white">
        <main className="mx-auto max-w-[1100px] px-[22px] pt-24 lg:px-[50px]">
          <h1 className="text-5xl font-extrabold tracking-[-0.03em]">Something went wrong</h1>
          <p className="text-mist mt-5 text-xl">
            The site is temporarily unavailable. Try again in a moment.
          </p>
          <button
            type="button"
            onClick={reset}
            className="bg-sand text-ink mt-9 inline-flex min-h-[52px] cursor-pointer items-center rounded-full px-[26px] text-lg font-semibold"
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
