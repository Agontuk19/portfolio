import { beforeEach, expect, test, vi } from "vitest";
import { getContributions, parseContributions } from "./contributions";

vi.mock("next/cache", () => ({
  unstable_cache: (read: () => Promise<unknown>) => read,
}));

const fetchMock = vi.fn<typeof fetch>();

const day = (date: string, count: number, level: string) => ({
  date,
  contributionCount: count,
  contributionLevel: level,
});

const body = {
  data: {
    user: {
      contributionsCollection: {
        contributionCalendar: {
          totalContributions: 3,
          weeks: [
            {
              contributionDays: [
                day("2026-01-04", 0, "NONE"),
                day("2026-01-05", 2, "SECOND_QUARTILE"),
              ],
            },
            { contributionDays: [day("2026-01-11", 1, "FIRST_QUARTILE")] },
          ],
        },
      },
    },
  },
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("API_BASE_URL", "http://api.test");
  vi.stubEnv("GITHUB_LOGIN", "someone");
  vi.stubEnv("GITHUB_TOKEN", "secret-token");
});

test("keeps dates, counts and levels, and sums them", () => {
  const result = parseContributions("someone", body);

  expect(result.total).toBe(3);
  expect(result.activeDays).toBe(2);
  expect(result.days[1]).toEqual({ date: "2026-01-05", count: 2, level: 2 });
});

test.each([
  {},
  { data: { user: null } },
  { data: { user: { contributionsCollection: { contributionCalendar: { weeks: [{}] } } } } },
  {
    data: {
      user: {
        contributionsCollection: {
          contributionCalendar: { weeks: [{ contributionDays: [day("soon", 1, "NONE")] }] },
        },
      },
    },
  },
])("refuses an unexpected response %#", (unexpected) => {
  expect(() => parseContributions("someone", unexpected)).toThrow();
});

test("asks GitHub for the configured account with the token", async () => {
  fetchMock.mockResolvedValue(Response.json(body));

  await expect(getContributions()).resolves.toMatchObject({ login: "someone", total: 3 });

  const [url, init] = fetchMock.mock.calls[0] ?? [];
  expect(url).toBe("https://api.github.com/graphql");
  expect(init?.headers).toMatchObject({ authorization: "bearer secret-token" });
  expect(JSON.parse(init?.body as string)).toMatchObject({ variables: { login: "someone" } });
});

test("hides the section without configuration, never calling GitHub", async () => {
  vi.stubEnv("GITHUB_LOGIN", "");
  vi.stubEnv("GITHUB_TOKEN", "");

  await expect(getContributions()).resolves.toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
});

test("hides the section when GitHub fails, without logging the token", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  fetchMock.mockResolvedValue(new Response("bad credentials", { status: 401 }));

  await expect(getContributions()).resolves.toBeNull();

  expect(log).toHaveBeenCalledOnce();
  expect(JSON.stringify(log.mock.calls)).not.toContain("secret-token");
});
