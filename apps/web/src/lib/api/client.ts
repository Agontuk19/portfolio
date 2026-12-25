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

type Parameters<Path extends GetPath> = paths[Path]["get"] extends { parameters: infer P }
  ? P
  : never;

/** Path and query parameters, typed from the contract. Only the ones a path declares are allowed. */
export type ReadOptions<Path extends GetPath> = (Parameters<Path> extends { path: infer P }
  ? { path: P }
  : { path?: never }) &
  (Parameters<Path> extends { query?: infer Q } ? { query?: Q } : { query?: never });

type ParameterValue = string | number | boolean | null | undefined;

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

/** The address of a read, relative to the API. Path parameters are encoded, empty queries left out. */
export function apiPath<Path extends GetPath>(path: Path, options?: ReadOptions<Path>): string {
  const values = (options?.path ?? {}) as Record<string, ParameterValue>;
  const filled = path.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = values[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(
    (options?.query ?? {}) as Record<string, ParameterValue>,
  )) {
    if (value !== undefined && value !== null) query.set(name, String(value));
  }
  const search = query.toString();
  return search ? `${filled}?${search}` : filled;
}

/** Sends a read and returns the successful response. Errors become an `ApiError`. */
async function send(relativeUrl: string): Promise<Response> {
  const { apiBaseUrl, apiNeedsIdentity } = readEnv();
  const headers = await identityHeaders(apiNeedsIdentity);
  let response: Response;
  try {
    response = await fetchWithRetry(`${apiBaseUrl}${relativeUrl}`, {
      // Caching, where wanted, happens around the whole read: see lib/api/cache.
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
  return response;
}

/** Reads JSON from the backend without caching. */
export async function apiGet<Path extends GetPath>(
  path: Path,
  ...[options]: Parameters<Path> extends { path: object }
    ? [ReadOptions<Path>]
    : [ReadOptions<Path>?]
): Promise<GetResponse<Path>> {
  const response = await send(apiPath(path, options));
  try {
    return (await response.json()) as GetResponse<Path>;
  } catch (error) {
    throw new ApiError(response.status, "unexpected_response", { cause: error });
  }
}

/** Reads a binary resource, such as an image, and returns the response for streaming. */
export async function apiGetRaw<Path extends GetPath>(
  path: Path,
  options: ReadOptions<Path>,
): Promise<Response> {
  return send(apiPath(path, options));
}

/** Whether an error means the resource does not exist, as opposed to a failure. */
export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}
