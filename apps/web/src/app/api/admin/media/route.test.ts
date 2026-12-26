import { beforeEach, expect, test, vi } from "vitest";
import { ApiError, apiUpload } from "@/lib/api/client";
import { findSession } from "@/lib/auth/session";
import { POST } from "./route";

vi.mock("@/lib/auth/session", () => ({ findSession: vi.fn() }));
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  apiUpload: vi.fn(),
}));

function request({ origin = "https://site.test", length = "100", withFile = true } = {}): Request {
  const form = new FormData();
  if (withFile) form.set("file", new File(["x"], "x.png", { type: "image/png" }));
  form.set("alt_text", "A cover");
  // jsdom and Node do not share a FormData, so the parsed form is given directly.
  return {
    headers: new Headers({ origin, host: "site.test", "content-length": length }),
    formData: () => Promise.resolve(form),
  } as Request;
}

const SESSION = {
  token: "token",
  info: { email: "owner@example.test", expires_at: "2027-01-01T00:00:00Z" },
};

beforeEach(() => {
  vi.mocked(findSession).mockResolvedValue(SESSION);
  vi.mocked(apiUpload)
    .mockReset()
    .mockResolvedValue(Response.json({ id: "1" }));
});

test("passes the image on with the session", async () => {
  const response = await POST(request());

  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({ id: "1" });
  expect(vi.mocked(apiUpload).mock.calls[0]?.[0]).toBe("token");
});

test.each([
  ["another site", { origin: "https://evil.test" }, 403],
  ["a body that is too large", { length: "5000000" }, 413],
  ["a body of unknown size", { length: "" }, 413],
  ["a form without a file", { withFile: false }, 422],
])("refuses %s", async (_, options, status) => {
  expect((await POST(request(options))).status).toBe(status);
  expect(apiUpload).not.toHaveBeenCalled();
});

test("refuses a visitor without a session", async () => {
  vi.mocked(findSession).mockResolvedValue(null);

  expect((await POST(request())).status).toBe(401);
  expect(apiUpload).not.toHaveBeenCalled();
});

test("reports the API's own refusal", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.mocked(apiUpload).mockRejectedValue(new ApiError(415, "unsupported_media_type"));

  expect((await POST(request())).status).toBe(415);
});

test("says so when the session cannot be checked", async () => {
  vi.mocked(findSession).mockRejectedValue(new ApiError(null, "unreachable"));

  expect((await POST(request())).status).toBe(503);
  expect(apiUpload).not.toHaveBeenCalled();
});
