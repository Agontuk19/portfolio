import { beforeEach, expect, test, vi } from "vitest";

type CacheArgs = [read: () => Promise<unknown>, key: string[], options: object];
const unstableCache = vi.fn((...args: CacheArgs) => args[0]);
vi.mock("next/cache", () => ({ unstable_cache: unstableCache }));

beforeEach(() => {
  vi.resetModules();
  unstableCache.mockClear();
});

test("keys every entry by release, so a deployment never reads older data", async () => {
  vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "abc123");
  const { cachedRead, tags } = await import("./cache");

  await expect(cachedRead(["profile"], tags.profile, () => Promise.resolve(1))).resolves.toBe(1);

  expect(unstableCache).toHaveBeenCalledWith(expect.any(Function), ["abc123", "profile"], {
    revalidate: 86_400,
    tags: ["profile"],
  });
});

test("uses a fixed key part where there is no release", async () => {
  vi.stubEnv("VERCEL_GIT_COMMIT_SHA", undefined);
  const { cachedRead } = await import("./cache");

  await cachedRead(["skills"], "skills", () => Promise.resolve([]));

  expect(unstableCache).toHaveBeenCalledWith(
    expect.any(Function),
    ["local", "skills"],
    expect.anything(),
  );
});
