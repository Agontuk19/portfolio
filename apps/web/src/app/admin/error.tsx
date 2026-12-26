"use client";

/** Shown inside the dashboard when the API cannot be reached. */
export default function AdminError({ reset }: Readonly<{ reset: () => void }>) {
  return (
    <main className="bg-cream min-h-screen px-[22px] pt-24 lg:px-[50px]">
      <h1 className="text-4xl font-extrabold tracking-[-0.03em]">The dashboard did not load</h1>
      <p className="text-slate mt-3 text-lg">The service behind it may be starting up.</p>
      <button
        type="button"
        onClick={reset}
        className="bg-navy mt-7 h-12 rounded-full px-7 font-semibold text-white"
      >
        Try again
      </button>
    </main>
  );
}
