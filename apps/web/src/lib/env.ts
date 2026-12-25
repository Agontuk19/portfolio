import "server-only";

export type Env = Readonly<{
  apiBaseUrl: string;
  /** Whether the API is protected, so that calls must prove that they come from this service. */
  apiNeedsIdentity: boolean;
}>;

/** Reads server configuration, failing with the name of any invalid variable. */
export function readEnv(source: Record<string, string | undefined> = process.env): Env {
  const value = source.API_BASE_URL;
  const protocol = URL.parse(value ?? "")?.protocol;
  if (!value || (protocol !== "https:" && protocol !== "http:")) {
    throw new Error("API_BASE_URL must be an absolute http(s) URL.");
  }
  // Plain HTTP carries no identity, so it is only for a local or containerized API.
  if (source.VERCEL && protocol !== "https:") {
    throw new Error("API_BASE_URL must use https when deployed.");
  }
  return { apiBaseUrl: value.replace(/\/+$/, ""), apiNeedsIdentity: protocol === "https:" };
}

/** The commit this deployment was built from. Vercel provides it, and it is absent elsewhere. */
export function readRelease(
  source: Record<string, string | undefined> = process.env,
): string | undefined {
  return source.VERCEL_GIT_COMMIT_SHA;
}
