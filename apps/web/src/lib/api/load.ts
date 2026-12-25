import "server-only";

import { ApiError } from "./client";
import type { components } from "./schema.gen";

export type Schemas = components["schemas"];

/** Content that loaded, or a failure the page shows as a notice instead of an error page. */
export type Loaded<T> = Readonly<{ ok: true; value: T }> | Readonly<{ ok: false }>;

/**
 * Runs a read for secondary content. A backend failure is logged and returned, so the rest
 * of the page still renders. Any other error is a bug and propagates.
 */
export async function load<T>(what: string, read: () => Promise<T>): Promise<Loaded<T>> {
  try {
    return { ok: true, value: await read() };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    console.error(`${what} is unavailable.`, { status: error.status, code: error.code });
    return { ok: false };
  }
}
