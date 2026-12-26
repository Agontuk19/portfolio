import "server-only";

import { ApiError } from "./client";
import { SIGNED_OUT, type SaveFailure } from "./save-result";

/** What the owner is told about a refused save. `known` gives words to the API's codes. */
export function describeFailure(
  error: unknown,
  known: Readonly<Record<string, Readonly<{ message: string; field?: string }>>> = {},
): SaveFailure {
  if (!(error instanceof ApiError)) throw error;
  if (error.status === 401) return SIGNED_OUT;
  const match = known[error.code];
  if (match) {
    const { message, field } = match;
    return { ok: false, message, fields: field ? { [field]: message } : {} };
  }
  if (error.fields.length > 0) {
    const fields: Record<string, string> = {};
    for (const { field, message } of error.fields) {
      const text = message.replace(/^Value error, /, "");
      fields[field] = text;
      fields[field.split(".")[0] ?? ""] ??= text;
    }
    // A rule about several fields, such as the order of two dates, names none of them.
    return { ok: false, message: fields[""] ?? "Some fields need another look.", fields };
  }
  console.error("A change was not saved.", { status: error.status, code: error.code });
  return {
    ok: false,
    message: "Nothing was saved. Check your connection and try again.",
    fields: {},
  };
}
