"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError, apiCall } from "@/lib/api/client";
import { clientAddress } from "@/lib/auth/origin";
import {
  forgetSession,
  isSignedOut,
  readSessionToken,
  SIGN_IN_PATH,
  storeSession,
} from "@/lib/auth/session";

export type SignInState = Readonly<{
  error: string | null;
  /** Counts failures, so that the form can react to the same error twice. */
  attempt: number;
  done: boolean;
}>;

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

function explain(error: ApiError): string {
  if (error.status === 401) {
    // Always the same words, so that they never tell which part was wrong.
    return "The email, password or code is wrong. If your details are correct, wait 15 minutes and try again.";
  }
  if (error.status === 422) return "Enter your email, password and the six-digit code.";
  if (error.status === 429) {
    const minutes = Math.ceil((error.retryAfter ?? 900) / 60);
    return `Too many attempts. Try again in ${String(minutes)} ${minutes === 1 ? "minute" : "minutes"}.`;
  }
  return "Sign-in is not available right now. Try again in a moment.";
}

export async function signIn(previous: SignInState, form: FormData): Promise<SignInState> {
  try {
    const session = await apiCall("post", "/api/v1/auth/login", {
      body: {
        email: text(form, "email"),
        password: text(form, "password"),
        // Authenticator apps show a space in the middle.
        totp_code: text(form, "code").replaceAll(/\s/g, ""),
      },
      headers: { "x-client-ip": clientAddress(await headers()) },
    });
    await storeSession(session.token, session.expires_at);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.status === null || error.status >= 500) {
      console.error("Sign-in is unavailable.", { status: error.status, code: error.code });
    }
    return { error: explain(error), attempt: previous.attempt + 1, done: false };
  }
  // The form opens the dashboard itself, once the tide has covered the screen.
  return { ...previous, error: null, done: true };
}

export async function signOut(): Promise<void> {
  const token = await readSessionToken();
  if (token) {
    try {
      await apiCall("post", "/api/v1/auth/logout", { token });
    } catch (error) {
      // An expired session is signed out already. Otherwise it ends by itself within the hour.
      if (!isSignedOut(error)) console.error("The session could not be ended early.");
    }
  }
  await forgetSession();
  redirect(SIGN_IN_PATH);
}
