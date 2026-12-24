import "server-only";

import { readEnv } from "./env";

/** Stops the process on invalid configuration, so that a bad release never takes traffic. */
export function exitOnInvalidEnv(): void {
  try {
    readEnv();
  } catch (error) {
    console.error("Invalid configuration, stopping.", error);
    process.exit(1);
  }
}
