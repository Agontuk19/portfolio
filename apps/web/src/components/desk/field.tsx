import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const BOX =
  "mt-2 block w-full rounded-[18px] border border-(--field-edge) bg-(--field) px-5 text-[1.0625rem] text-(--field-text) outline-none transition-[background-color,border-color] duration-300 hover:bg-(--field-active) focus:border-(--field-accent) focus:bg-(--field-active) aria-invalid:border-(--field-problem)";

type FrameProps = Readonly<{
  id: string;
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: ReactNode;
}>;

/** A label above an input, and its hint or error below, tied to it for screen readers. */
function Frame({ id, label, hint, error, children }: FrameProps) {
  return (
    <div data-pull className="group/field min-w-0">
      <label
        htmlFor={id}
        className="font-medium text-(--field-label) transition-colors duration-300 group-focus-within/field:text-(--field-accent)"
      >
        {label}
      </label>
      {children}
      {(error ?? hint) && (
        <p
          id={`${id}-note`}
          className={cn("mt-1.5", error ? "text-(--field-problem)" : "text-(--field-note)")}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

type FieldProps = Readonly<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string | undefined;
  type?: "text" | "date" | "url" | "number" | "password";
  autoComplete?: string;
  /** Makes it a text area of this height. */
  rows?: number;
  maxLength?: number;
  readOnly?: boolean;
  options?: readonly string[];
}>;

/** One labelled input of an editor. Its colours come from `field-dark` or `field-light`. */
export function Field({
  label,
  value,
  onChange,
  hint,
  error,
  type = "text",
  autoComplete,
  rows,
  maxLength,
  readOnly = false,
  options,
}: FieldProps) {
  const id = useId();
  const shared = {
    id,
    value,
    maxLength,
    readOnly,
    "aria-invalid": error !== undefined,
    "aria-describedby": hint || error ? `${id}-note` : undefined,
    className: cn(
      BOX,
      readOnly && "text-(--field-note)",
      rows ? "field-sizing-content resize-y py-4 leading-relaxed" : "h-14",
      // Text areas grow with the text, from a height that suits it.
      rows && (rows > 5 ? "min-h-96" : "min-h-28"),
    ),
    onChange: (event: { target: { value: string } }) => {
      onChange(event.target.value);
    },
  };
  return (
    <Frame id={id} label={label} hint={hint} error={error}>
      {rows ? (
        <textarea rows={rows} {...shared} />
      ) : (
        <input
          type={type}
          autoComplete={autoComplete}
          min={type === "number" ? 0 : undefined}
          list={options && `${id}-options`}
          {...shared}
        />
      )}
      {options && (
        <datalist id={`${id}-options`}>
          {options.map((option) => (
            <option key={option} value={option} />
          ))}
        </datalist>
      )}
    </Frame>
  );
}

/** One choice out of a few. */
export function SelectField<Value extends string>({
  label,
  value,
  choices,
  onChange,
  hint,
  error,
}: Readonly<{
  label: string;
  value: Value;
  choices: readonly Readonly<{ value: Value; label: string }>[];
  onChange: (value: Value) => void;
  hint?: string;
  error?: string | undefined;
}>) {
  const id = useId();
  return (
    <Frame id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <select
          id={id}
          value={value}
          aria-invalid={error !== undefined}
          aria-describedby={hint || error ? `${id}-note` : undefined}
          onChange={(event) => {
            const chosen = choices.find((choice) => choice.value === event.target.value);
            if (chosen) onChange(chosen.value);
          }}
          className={cn(BOX, "h-14 appearance-none truncate pr-12")}
        >
          {choices.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </select>
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-5 size-4 -translate-y-1/2 stroke-(--field-note)"
        >
          <path d="M3 6l5 5 5-5" fill="none" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </div>
    </Frame>
  );
}
