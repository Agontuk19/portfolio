import "server-only";

export type GitHubEnv = Readonly<{ login: string; token: string }>;

export type Env = Readonly<{
  apiBaseUrl: string;
  /** Whether the API is protected, so that calls must prove that they come from this service. */
  apiNeedsIdentity: boolean;
  /** Absent when the GitHub section is not configured, which hides it. */
  github: GitHubEnv | undefined;
}>;

// GitHub's own rule: letters, digits and single hyphens, at most 39 characters.
const GITHUB_LOGIN = /^[A-Za-z0-9](?:-?[A-Za-z0-9]){0,38}$/;

function readGitHub(source: Record<string, string | undefined>): GitHubEnv | undefined {
  const login = source.GITHUB_LOGIN?.trim() ?? "";
  const token = source.GITHUB_TOKEN?.trim() ?? "";
  if (!login && !token) return undefined;
  if (!login || !token) throw new Error("Set both GITHUB_LOGIN and GITHUB_TOKEN, or neither.");
  if (!GITHUB_LOGIN.test(login)) throw new Error("GITHUB_LOGIN is not a GitHub account name.");
  return { login, token };
}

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
  return {
    apiBaseUrl: value.replace(/\/+$/, ""),
    apiNeedsIdentity: protocol === "https:",
    github: readGitHub(source),
  };
}

/** The commit this deployment was built from. Vercel provides it, and it is absent elsewhere. */
export function readRelease(
  source: Record<string, string | undefined> = process.env,
): string | undefined {
  return source.VERCEL_GIT_COMMIT_SHA;
}

/**
 * The site's public address, such as "https://example.com". Absent on previews and local copies,
 * which keeps them out of search engines. Vercel provides both variables, and the address follows
 * the project's own domain once one is connected.
 */
export function readSiteUrl(
  source: Record<string, string | undefined> = process.env,
): string | undefined {
  const host = source.VERCEL_PROJECT_PRODUCTION_URL;
  if (source.VERCEL_ENV !== "production" || !host) return undefined;
  return `https://${host}`;
}

/** Google's proof that the owner controls the site. Absent until it is set, and public by nature. */
export function readGoogleVerification(
  source: Record<string, string | undefined> = process.env,
): string | undefined {
  const value = source.GOOGLE_SITE_VERIFICATION?.trim() ?? "";
  // Google shows a complete tag, and only its content belongs here. Either one works.
  return (/content="([^"]+)"/.exec(value)?.[1] ?? value) || undefined;
}
