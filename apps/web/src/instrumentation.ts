/** Runs once when the server starts. Next.js would otherwise keep serving errors. */
export async function register(): Promise<void> {
  // Next.js also compiles this file for the edge runtime, which cannot exit.
  // eslint-disable-next-line no-restricted-properties -- build-time constant, not configuration
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { exitOnInvalidEnv } = await import("@/lib/exit-on-invalid-env");
  exitOnInvalidEnv();
}
