import { ApiError, apiUpload } from "@/lib/api/client";
import { isSameOrigin } from "@/lib/auth/origin";
import { findSession, type OwnerSession } from "@/lib/auth/session";

// The file's own limit, plus room for the form around it.
const MAX_BODY_BYTES = 4 * 1024 * 1024 + 16 * 1024;

function refuse(status: number, code: string): Response {
  return Response.json({ code }, { status, headers: { "cache-control": "no-store" } });
}

/** Passes the owner's image to the API, which checks both again. */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request.headers)) return refuse(403, "foreign_origin");
  const length = Number(request.headers.get("content-length"));
  if (!length || length > MAX_BODY_BYTES) return refuse(413, "payload_too_large");

  let session: OwnerSession | null;
  try {
    session = await findSession();
  } catch {
    return refuse(503, "unavailable");
  }
  if (!session) return refuse(401, "session_required");

  let received: FormData;
  try {
    received = await request.formData();
  } catch {
    return refuse(422, "validation_error");
  }
  const file = received.get("file");
  const altText = received.get("alt_text");
  if (!(file instanceof File) || typeof altText !== "string") {
    return refuse(422, "validation_error");
  }
  const form = new FormData();
  form.set("file", file);
  form.set("alt_text", altText);
  try {
    const stored: unknown = await (await apiUpload(session.token, form)).json();
    return Response.json(stored, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    console.error("An image was not stored.", { status: error.status, code: error.code });
    return refuse(error.status ?? 503, error.code);
  }
}
