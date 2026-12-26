import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ApiError, apiCall } from "@/lib/api/client";
import type { Schemas } from "@/lib/api/load";
import { readEnv } from "@/lib/env";

export const SIGN_IN_PATH = "/admin/sign-in";

// 32 random bytes in base64url, as the API issues them.
const TOKEN = /^[\w-]{43}$/;

/**
 * The browser ties a `__Host-` cookie to this host and to HTTPS. Only local development, which
 * has neither HTTPS nor a protected API, uses the plain form.
 */
function cookieSettings() {
  const secure = readEnv().apiNeedsIdentity;
  return {
    name: secure ? "__Host-session" : "session",
    options: { secure, httpOnly: true, sameSite: "strict", path: "/" } as const,
  };
}

export async function readSessionToken(): Promise<string | undefined> {
  const token = (await cookies()).get(cookieSettings().name)?.value;
  // Anything else never came from here. It could even break the request's header.
  return token && TOKEN.test(token) ? token : undefined;
}

/** Only possible in a Server Action or Route Handler, like every cookie change. */
export async function storeSession(token: string, expiresAt: string): Promise<void> {
  const { name, options } = cookieSettings();
  (await cookies()).set(name, token, { ...options, expires: new Date(expiresAt) });
}

export async function forgetSession(): Promise<void> {
  const { name, options } = cookieSettings();
  (await cookies()).set(name, "", { ...options, maxAge: 0 });
}

export function isSignedOut(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export type OwnerSession = Readonly<{ token: string; info: Schemas["SessionInfo"] }>;

/**
 * The owner's session, confirmed by the API, or null. Every page and handler of the dashboard
 * asks for it, because a layout does not run again on each navigation.
 */
export const findSession = cache(async (): Promise<OwnerSession | null> => {
  const token = await readSessionToken();
  if (!token) return null;
  try {
    return { token, info: await apiCall("get", "/api/v1/auth/session", { token }) };
  } catch (error) {
    if (isSignedOut(error)) return null;
    throw error;
  }
});

/** The owner's session. Anyone else is sent to sign in. */
export async function requireSession(): Promise<OwnerSession> {
  return (await findSession()) ?? redirect(SIGN_IN_PATH);
}
