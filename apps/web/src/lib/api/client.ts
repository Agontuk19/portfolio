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

type Method = "get" | "post" | "put" | "patch" | "delete";
type Operation<Path extends keyof paths, M extends Method> = paths[Path][M];

/** Paths that the contract gives an operation with this method. */
type PathWith<M extends Method> = {
  [Path in keyof paths]: paths[Path] extends Record<M, object> ? Path : never;
}[keyof paths];

type RequestBody<O> = O extends {
  requestBody: { content: { "application/json": infer Body } };
}
  ? { body: Body }
  : { body?: never };

type PathParameters<O> = O extends { parameters: { path: infer P extends object } }
  ? { path: P }
  : { path?: never };

type Result<O> = O extends {
  responses: { 200: { content: { "application/json": infer Body } } };
}
  ? Body
  : O extends { responses: { 201: { content: { "application/json": infer Body } } } }
    ? Body
    : undefined;

type ParameterValue = string | number | boolean | null | undefined;

/** One rejected field, as the API names it. */
export type FieldProblem = Readonly<{ field: string; message: string }>;

type ApiErrorOptions = ErrorOptions &
  Readonly<{ fields?: readonly FieldProblem[]; retryAfter?: number }>;

/** A failed backend call. `status` is null when no response arrived. */
export class ApiError extends Error {
  override readonly name = "ApiError";
  readonly fields: readonly FieldProblem[];
  /** Seconds after which trying again can help, if the API said so. */
  readonly retryAfter: number | null;

  constructor(
    readonly status: number | null,
    readonly code: string,
    options?: ApiErrorOptions,
  ) {
    super(`API request failed: ${code}`, options);
    this.fields = options?.fields ?? [];
    this.retryAfter = options?.retryAfter ?? null;
  }
}

function readFields(body: object): FieldProblem[] {
  if (!("errors" in body) || !Array.isArray(body.errors)) return [];
  return body.errors.filter(
    (item: unknown): item is FieldProblem =>
      typeof item === "object" &&
      item !== null &&
      "field" in item &&
      typeof item.field === "string" &&
      "message" in item &&
      typeof item.message === "string",
  );
}

async function readProblem(response: Response): Promise<ApiError> {
  const seconds = Number(response.headers.get("retry-after"));
  const retryAfter = seconds > 0 ? { retryAfter: seconds } : {};
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body && "code" in body && typeof body.code === "string") {
      return new ApiError(response.status, body.code, { fields: readFields(body), ...retryAfter });
    }
  } catch {
    // The response did not come from the API, for example a platform error page.
  }
  return new ApiError(response.status, "unexpected_response", retryAfter);
}

async function identityHeaders(isNeeded: boolean): Promise<Record<string, string>> {
  if (!isNeeded) return {};
  try {
    return { "x-vercel-trusted-oidc-idp-token": await getVercelOidcToken() };
  } catch (error) {
    throw new ApiError(null, "identity_unavailable", { cause: error });
  }
}

/** Tries a read once more if the connection fails. Changes and timeouts are not repeated. */
async function fetchWithRetry(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    if (init.signal?.aborted || init.method !== "GET") throw error;
    return fetch(url, init);
  }
}

function fillPath(path: string, given: object = {}): string {
  const values = given as Record<string, ParameterValue>;
  return path.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = values[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/** The address of a read, relative to the API. Path parameters are encoded, empty queries left out. */
export function apiPath<Path extends GetPath>(path: Path, options?: ReadOptions<Path>): string {
  return fillAddress(path, options);
}

function fillAddress(
  path: string,
  options?: Readonly<{ path?: unknown; query?: unknown }>,
): string {
  const filled = fillPath(path, options?.path as object | undefined);
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(
    (options?.query ?? {}) as Record<string, ParameterValue>,
  )) {
    if (value !== undefined && value !== null) query.set(name, String(value));
  }
  const search = query.toString();
  return search ? `${filled}?${search}` : filled;
}

type Request = Readonly<{
  method?: Method;
  headers?: Record<string, string>;
  body?: string | FormData;
}>;

/** Sends a request and returns the successful response. Errors become an `ApiError`. */
async function send(relativeUrl: string, request: Request = {}): Promise<Response> {
  const { apiBaseUrl, apiNeedsIdentity } = readEnv();
  const headers = { ...request.headers, ...(await identityHeaders(apiNeedsIdentity)) };
  let response: Response;
  try {
    response = await fetchWithRetry(`${apiBaseUrl}${relativeUrl}`, {
      // Caching, where wanted, happens around the whole read: see lib/api/cache.
      cache: "no-store",
      method: (request.method ?? "get").toUpperCase(),
      body: request.body,
      headers,
      // Vercel redirects a rejected call to its sign-in page, which is never an answer.
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new ApiError(null, "unreachable", { cause: error });
  }
  if (!response.ok) {
    throw await readProblem(response);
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

type QueryParameters<O> = O extends { parameters: { query?: infer Q } }
  ? { query?: Q }
  : { query?: never };

type CallOptions<O> = PathParameters<O> &
  QueryParameters<O> &
  RequestBody<O> &
  Readonly<{ token?: string; headers?: Record<string, string> }>;

/**
 * Calls an endpoint as the signed-in owner, or signs in. Never cached. `token` identifies the
 * session, and only `lib/auth` reads it from the cookie.
 */
export async function apiCall<M extends Method, Path extends PathWith<M>>(
  method: M,
  path: Path,
  options: CallOptions<Operation<Path, M>>,
): Promise<Result<Operation<Path, M>>> {
  const response = await send(fillAddress(path, options), {
    method,
    headers: {
      ...options.headers,
      ...(options.token && { authorization: `Bearer ${options.token}` }),
      ...(options.body !== undefined && { "content-type": "application/json" }),
    },
    ...(options.body !== undefined && { body: JSON.stringify(options.body) }),
  });
  if (response.status === 204) return undefined as Result<Operation<Path, M>>;
  try {
    return (await response.json()) as Result<Operation<Path, M>>;
  } catch (error) {
    throw new ApiError(response.status, "unexpected_response", { cause: error });
  }
}

/** Passes an uploaded file on. `fetch` sets the content type, with its boundary. */
export async function apiUpload(token: string, form: FormData): Promise<Response> {
  return send("/api/v1/admin/media", {
    method: "post",
    headers: { authorization: `Bearer ${token}` },
    body: form,
  });
}
