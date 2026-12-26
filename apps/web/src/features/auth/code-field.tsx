import { cn } from "@/lib/utils";

const LENGTH = 6;

/**
 * The one-time code as six places. A single real input lies over them, so that pasting,
 * password managers and screen readers work as with any other field.
 */
export function CodeField({
  value,
  onChange,
}: Readonly<{ value: string; onChange: (value: string) => void }>) {
  return (
    <label className="block">
      <span className="text-mist">Code from your authenticator app</span>
      <span className="group relative mt-3 flex gap-2.5">
        {Array.from({ length: LENGTH }, (_, index) => {
          const digit = value[index];
          return (
            <span
              key={index}
              aria-hidden="true"
              className={cn(
                "bg-navy-raised grid h-16 flex-1 place-items-center rounded-[18px] text-[1.75rem] font-bold tabular-nums transition-[background-color,color,box-shadow,translate] duration-300",
                digit && "bg-sand text-ink motion-safe:-translate-y-1",
                index === Math.min(value.length, LENGTH - 1) &&
                  "group-focus-within:ring-sand/80 group-focus-within:ring-2",
              )}
            >
              {digit && <span className="animate-pop">{digit}</span>}
            </span>
          );
        })}
        <input
          name="code"
          value={value}
          onChange={(event) => {
            onChange(event.target.value.replaceAll(/\D/g, "").slice(0, LENGTH));
          }}
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          minLength={LENGTH}
          className="absolute inset-0 w-full cursor-text rounded-[18px] bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent"
        />
      </span>
    </label>
  );
}
