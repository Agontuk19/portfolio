import { FEATURED_PLACES } from "./places";

const NAMES = new Intl.ListFormat("en", { type: "conjunction" });

/** Whether the project is on the home page. When its places are taken, it says by which. */
export function HomePlace({
  checked,
  others,
  error,
  onChange,
}: Readonly<{
  checked: boolean;
  /** Titles of the other projects on the home page. */
  others: readonly string[];
  error?: string | undefined;
  onChange: (checked: boolean) => void;
}>) {
  const isFull = !checked && others.length >= FEATURED_PLACES;
  const taken = Math.min(others.length + (checked ? 1 : 0), FEATURED_PLACES);
  return (
    <div data-pull className="bg-navy-raised rounded-[22px] p-5">
      <label className="flex min-h-8 items-center justify-between gap-4 text-lg font-medium has-disabled:text-haze">
        Show on the home page
        <span className="relative h-8 w-14 shrink-0">
          <input
            type="checkbox"
            role="switch"
            checked={checked}
            disabled={isFull}
            aria-describedby="home-place-note"
            onChange={(event) => {
              onChange(event.target.checked);
            }}
            className="peer bg-rule checked:bg-sand absolute inset-0 cursor-pointer appearance-none rounded-full transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-50"
          />
          <span className="bg-cream peer-checked:bg-navy pointer-events-none absolute top-1 left-1 size-6 rounded-full transition-[translate,background-color] duration-300 ease-out peer-checked:translate-x-6 peer-disabled:opacity-50" />
        </span>
      </label>
      <p id="home-place-note" className={error ? "text-sand mt-2" : "text-haze mt-2 text-pretty"}>
        {error ??
          (isFull
            ? `All ${String(FEATURED_PLACES)} places are taken by ${NAMES.format(others)}. Take one of them off the home page first.`
            : `${String(taken)} of ${String(FEATURED_PLACES)} places taken.`)}
      </p>
    </div>
  );
}
