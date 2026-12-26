"use client";

import { useState, useTransition } from "react";
import { Field } from "@/components/desk/field";
import { PILL, QUIET } from "@/components/desk/pills";
import { NOT_SENT, type SaveFailure } from "@/lib/api/save-result";
import { cn } from "@/lib/utils";
import { changePassword } from "./change-password";
import { CodeField } from "./code-field";

const MIN_LENGTH = 15;
const EMPTY = { current: "", next: "", again: "", code: "" };

/** Changes the password after both factors are entered again. */
export function PasswordForm({ email }: Readonly<{ email: string }>) {
  const [values, setValues] = useState(EMPTY);
  const [isShown, setIsShown] = useState(false);
  const [failure, setFailure] = useState<SaveFailure | null>(null);
  const [isDone, setIsDone] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { current, next, again, code } = values;
  const set = (name: keyof typeof EMPTY) => (value: string) => {
    setValues((before) => ({ ...before, [name]: value }));
    setIsDone(false);
  };
  const differs = again.length >= next.length && again !== next;
  const isReady = current !== "" && next !== "" && again === next && code.length === 6;

  function submit() {
    startTransition(async () => {
      const result = await changePassword({ current, next, code }).catch(() => NOT_SENT);
      // A code works only once, whatever came of it.
      setValues(result.ok ? EMPTY : { ...values, code: "" });
      setFailure(result.ok ? null : result);
      setIsDone(result.ok);
    });
  }

  const type = isShown ? "text" : "password";
  return (
    <main className="mx-auto max-w-[1320px] px-5 pt-8 md:px-10 md:pt-12 lg:pb-20 xl:px-14">
      <h1 className="animate-rise text-[2.5rem] leading-none font-extrabold tracking-[-0.04em] md:text-6xl lg:text-7xl">
        Password
      </h1>
      <p className="animate-rise text-slate mt-4 max-w-[52ch] text-lg text-pretty">
        Changing it signs out every other device. This one stays signed in.
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (isReady && !isPending) submit();
        }}
        className="field-dark animate-rise bg-navy mt-7 grid gap-x-14 gap-y-5 rounded-[28px] p-5 text-white md:mt-9 md:p-9 lg:grid-cols-2 lg:p-11"
      >
        {/* Tells a password manager which entry to update. */}
        <input type="text" autoComplete="username" value={email} readOnly hidden />
        <div className="grid min-w-0 gap-5">
          <Field
            label="Current password"
            type={type}
            autoComplete="current-password"
            value={current}
            maxLength={1024}
            onChange={set("current")}
          />
          <Field
            label="New password"
            type={type}
            autoComplete="new-password"
            value={next}
            maxLength={128}
            hint={`At least ${String(MIN_LENGTH)} characters. A few unrelated words work well.`}
            error={failure?.fields.new}
            onChange={set("next")}
          />
          <Field
            label="New password again"
            type={type}
            autoComplete="new-password"
            value={again}
            maxLength={128}
            error={differs ? "The two are not the same yet." : undefined}
            onChange={set("again")}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <CodeField value={code} onChange={set("code")} />
          <div aria-live="polite" className="empty:hidden">
            {failure && !isPending && (
              <p className="font-medium text-pretty text-(--field-problem)">{failure.message}</p>
            )}
            {isDone && (
              <p className="text-sand font-medium">
                Password changed. Other devices are signed out.
              </p>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-7 gap-y-3">
            <button
              type="submit"
              disabled={!isReady || isPending}
              className={cn(PILL, "bg-cream text-ink hover:bg-sand min-h-13 px-7")}
            >
              {isPending ? "Changing…" : "Change password"}
            </button>
            <button
              type="button"
              aria-pressed={isShown}
              onClick={() => {
                setIsShown(!isShown);
              }}
              className={QUIET}
            >
              {isShown ? "Hide passwords" : "Show passwords"}
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
