import { apiGetRaw, isNotFound } from "@/lib/api/client";
import { isUuid } from "@/lib/format";

// The API decides how long a file may be cached, and a document's name. Nothing else is
// forwarded.
const FORWARDED = [
  "content-type",
  "content-length",
  "cache-control",
  "content-disposition",
] as const;

/** Streams an image or document from the private API, which visitors cannot reach themselves. */
export async function GET(
  _request: Request,
  { params }: Readonly<{ params: Promise<{ id: string }> }>,
): Promise<Response> {
  const { id } = await params;
  if (!isUuid(id)) return new Response(null, { status: 404 });
  let upstream: Response;
  try {
    upstream = await apiGetRaw("/api/v1/media/{media_id}/content", { path: { media_id: id } });
  } catch (error) {
    if (isNotFound(error)) return new Response(null, { status: 404 });
    console.error(
      "A media file is unavailable.",
      error instanceof Error ? error.message : "unknown",
    );
    return new Response(null, { status: 503, headers: { "retry-after": "60" } });
  }
  const headers = new Headers({ "x-content-type-options": "nosniff" });
  for (const name of FORWARDED) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  // Documents are reached through the site. On their own in search results, they would show the
  // owner's details without it, and an old copy would stay there after it is replaced.
  if (!headers.get("content-type")?.startsWith("image/")) headers.set("x-robots-tag", "noindex");
  return new Response(upstream.body, { status: 200, headers });
}
