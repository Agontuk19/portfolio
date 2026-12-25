import "server-only";

import { getVercelOidcToken } from "@vercel/oidc";
import { readEnv } from "@/lib/env";
import type { paths } from "./schema.gen";

const TIMEOUT_MS = 10_000;

type GetPath = {
  [Path in keyof paths]: paths[Path] extends { get: object } ? Path : never;
}[keyof paths];

type GetResponse<Path extends GetPath> = paths[Path]["get"] extends {
  responses: { 200: { content: { "application/json": infer Body } } };
}
  ? Body
  : never;

/** A failed backend call. `status` is null when no response arrived. */
export class ApiError extends Error {
  override readonly name = "ApiError";

  constructor(
    readonly status: number | null,
    readonly code: string,
    options?: ErrorOptions,
  ) {
    super(`API request failed: ${code}`, options);
  }
}

async function readProblemCode(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body && "code" in body && typeof body.code === "string") {
      return body.code;
    }
  } catch {
    // The response did not come from the API, for example a platform error page.
  }
  return "unexpected_response";
}

async function identityHeaders(isNeeded: boolean): Promise<Record<string, string>> {
  if (!isNeeded) return {};
  try {
    return { "x-vercel-trusted-oidc-idp-token": await getVercelOidcToken() };
  } catch (error) {
    throw new ApiError(null, "identity_unavailable", { cause: error });
  }
}

/** Sends a read, trying once more if the connection fails. A timeout is not repeated. */
async function fetchWithRetry(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    if (init.signal?.aborted) throw error;
    return fetch(url, init);
  }
}

/** Reads from the backend without caching. */
export async function apiGet<Path extends GetPath>(path: Path): Promise<GetResponse<Path>> {
  const { apiBaseUrl, apiNeedsIdentity } = readEnv();
  const headers = await identityHeaders(apiNeedsIdentity);
  let response: Response;
  try {
    response = await fetchWithRetry(`${apiBaseUrl}${path}`, {
      cache: "no-store",
      headers,
      // Vercel redirects a rejected call to its sign-in page, which is never an answer.
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new ApiError(null, "unreachable", { cause: error });
  }
  if (!response.ok) {
    throw new ApiError(response.status, await readProblemCode(response));
  }
  try {
    return (await response.json()) as GetResponse<Path>;
  } catch (error) {
    throw new ApiError(response.status, "unexpected_response", { cause: error });
  }
}
