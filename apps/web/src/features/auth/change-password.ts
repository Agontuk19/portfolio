"use server";

import { ApiError, apiCall } from "@/lib/api/client";
import { describeFailure } from "@/lib/api/save";
import { SIGNED_OUT, type SaveOutcome } from "@/lib/api/save-result";
import { findSession } from "@/lib/auth/session";

const REFUSALS = {
  // Never says which of the two was wrong, or that a delay is active.
  reauthentication_failed: {
    message:
      "The current password or the code is wrong. If both are right, wait 15 minutes and try again.",
  },
  validation_error: {
    message: "Use 15 to 128 characters, and not your email address or your name.",
    field: "new",
  },
} as const;

type Passwords = Readonly<{ current: string; next: string; code: string }>;

/** Changes the password. The API checks both factors again and ends every other session. */
export async function changePassword({ current, next, code }: Passwords): Promise<SaveOutcome> {
  const session = await findSession();
  if (!session) return SIGNED_OUT;
  try {
    await apiCall("put", "/api/v1/auth/password", {
      token: session.token,
      body: { current_password: current, new_password: next, totp_code: code },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) {
      const minutes = Math.ceil((error.retryAfter ?? 900) / 60);
      return {
        ok: false,
        message: `Too many attempts. Try again in ${String(minutes)} ${minutes === 1 ? "minute" : "minutes"}.`,
        fields: {},
      };
    }
    return describeFailure(error, REFUSALS);
  }
  return { ok: true };
}
