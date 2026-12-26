"use client";

import { useRouter } from "next/navigation";
import { useActionState, useRef, useState, type ComponentProps } from "react";
import { prefersStillness } from "@/components/liquid";
import { cn } from "@/lib/utils";
import { signIn, type SignInState } from "./actions";
import { CodeField } from "./code-field";
import { Tide } from "./tide";

// As long as the tide needs to cover the screen.
const FLOOD_MS = 650;

/** One line to write on. Its label sits there until something is written, then makes room. */
function Line({ label, className, ...input }: ComponentProps<"input"> & { label: string }) {
  return (
    <label className="relative block">
      <input
        placeholder=" "
        required
        className={cn(
          "peer autofill-quiet block h-[4.25rem] w-full bg-transparent pt-6 text-xl text-white outline-none md:text-2xl",
          className,
        )}
        {...input}
      />
      <span className="text-mist pointer-events-none absolute top-1 left-0 origin-left transition-[translate,scale] duration-300 ease-out peer-placeholder-shown:translate-y-6 peer-placeholder-shown:scale-[1.3] peer-autofill:translate-y-0 peer-autofill:scale-100 peer-focus:translate-y-0 peer-focus:scale-100">
        {label}
      </span>
      <span className="bg-rule absolute inset-x-0 bottom-0 h-px" />
      <span className="bg-sand absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 rounded-full transition-transform duration-500 ease-out peer-focus:scale-x-100" />
    </label>
  );
}

export function SignInForm() {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [isShown, setIsShown] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [state, submit, isPending] = useActionState(
    async (previous: SignInState, data: FormData) => {
      const next = await signIn(previous, data);
      if (next.done) {
        setIsLeaving(true);
        await new Promise((resolve) => setTimeout(resolve, prefersStillness() ? 0 : FLOOD_MS));
        router.replace("/admin");
      } else {
        // The code is spent either way. The password stays, since only its owner sees this.
        setCode("");
      }
      return next;
    },
    { error: null, attempt: 0, done: false },
  );
  const isBusy = isPending || isLeaving;
  const filled = [email.includes("@"), password.length > 0, code.length === 6];
  const level = isLeaving ? 2 : isPending ? 1 : filled.filter(Boolean).length / 3;

  return (
    <>
      <Tide level={level} />
      <form
        ref={form}
        action={submit}
        className={cn(
          "w-full max-w-[430px] md:max-lg:max-w-[480px] transition-[opacity,translate] duration-300",
          isLeaving && "opacity-0 motion-safe:-translate-y-6",
        )}
      >
        <h1 className="animate-rise text-center text-[2.75rem] lg:text-left leading-none font-extrabold tracking-[-0.035em] md:text-6xl">
          Welcome back
        </h1>
        <div
          // A new key replays the shake for every failed attempt.
          key={state.attempt}
          className={cn("mt-8 grid gap-5 md:mt-10", state.error && "animate-refuse")}
        >
          <Line
            label="Email"
            name="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
          <div className="relative">
            <Line
              label="Password"
              name="password"
              type={isShown ? "text" : "password"}
              autoComplete="current-password"
              className="pr-16"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
            />
            <button
              type="button"
              aria-pressed={isShown}
              aria-label="Show password"
              onClick={() => {
                setIsShown(!isShown);
              }}
              className="text-mist absolute right-0 bottom-2 min-h-11 px-1 transition-colors hover:text-white"
            >
              {isShown ? "Hide" : "Show"}
            </button>
          </div>
          <div className="mt-3">
            <CodeField
              value={code}
              onChange={(next) => {
                setCode(next);
                // The sixth digit is the last thing anyone types here.
                if (next.length === 6 && next !== code && filled[0] && filled[1] && !isBusy) {
                  requestAnimationFrame(() => form.current?.requestSubmit());
                }
              }}
            />
          </div>
        </div>
        <p role="alert" className="text-sand mt-5 text-pretty empty:hidden">
          {!isBusy && state.error}
        </p>
        <button
          type="submit"
          disabled={isBusy}
          className="bg-cream text-ink hover:bg-sand mt-7 h-14 w-full rounded-full text-lg font-bold transition-[background-color,scale] duration-300 active:scale-[0.98]"
        >
          {isBusy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </>
  );
}
