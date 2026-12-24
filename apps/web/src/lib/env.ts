import "server-only";

export type Env = Readonly<{ apiBaseUrl: string }>;

/** Reads server configuration, failing with the name of any invalid variable. */
export function readEnv(source: Record<string, string | undefined> = process.env): Env {
  const value = source.API_BASE_URL;
  if (!value || !/^https?:$/.test(URL.parse(value)?.protocol ?? "")) {
    throw new Error("API_BASE_URL must be an absolute http(s) URL.");
  }
  return { apiBaseUrl: value.replace(/\/+$/, "") };
}
