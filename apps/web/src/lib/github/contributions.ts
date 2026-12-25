import "server-only";

import { cachedRead, tags } from "@/lib/api/cache";
import { readEnv } from "@/lib/env";

const ENDPOINT = "https://api.github.com/graphql";
const TIMEOUT_MS = 10_000;

const QUERY = `query ($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
  }
}`;

const LEVELS = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"];

export type ContributionDay = Readonly<{ date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }>;

export type Contributions = Readonly<{
  login: string;
  total: number;
  activeDays: number;
  /** Oldest first, one entry per day of the past year. */
  days: readonly ContributionDay[];
}>;

class GitHubError extends Error {
  override readonly name = "GitHubError";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readDay(value: unknown): ContributionDay {
  if (!isRecord(value)) throw new GitHubError("unexpected day");
  const { date, contributionCount: count, contributionLevel } = value;
  const level = LEVELS.indexOf(String(contributionLevel));
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new GitHubError("unexpected date");
  }
  if (typeof count !== "number" || !Number.isInteger(count) || count < 0 || level < 0) {
    throw new GitHubError("unexpected count");
  }
  return { date, count, level: level as ContributionDay["level"] };
}

/** Keeps only the dates and counts. Anything unexpected is an error, never a guess. */
export function parseContributions(login: string, body: unknown): Contributions {
  const calendar =
    isRecord(body) && isRecord(body.data) && isRecord(body.data.user)
      ? body.data.user.contributionsCollection
      : undefined;
  const weeks =
    isRecord(calendar) && isRecord(calendar.contributionCalendar)
      ? calendar.contributionCalendar.weeks
      : undefined;
  if (!Array.isArray(weeks)) throw new GitHubError("unexpected response");
  const days = weeks.flatMap((week: unknown) => {
    if (!isRecord(week) || !Array.isArray(week.contributionDays)) {
      throw new GitHubError("unexpected week");
    }
    return week.contributionDays.map(readDay);
  });
  return {
    login,
    total: days.reduce((sum, day) => sum + day.count, 0),
    activeDays: days.filter((day) => day.count > 0).length,
    days,
  };
}

async function fetchContributions(login: string, token: string): Promise<Contributions> {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    cache: "no-store",
    headers: { authorization: `bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
    redirect: "error",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new GitHubError(`status ${String(response.status)}`);
  return parseContributions(login, await response.json());
}

/**
 * The past year of public contributions, or null when GitHub is not configured or fails.
 * The section is secondary, so a failure hides it instead of breaking the page.
 */
export async function getContributions(): Promise<Contributions | null> {
  const github = readEnv().github;
  if (!github) return null;
  try {
    return await cachedRead(["github", github.login], tags.github, () =>
      fetchContributions(github.login, github.token),
    );
  } catch (error) {
    // The token is never part of an error, so the message is safe to log.
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : "unknown";
    console.error("GitHub contributions are unavailable.", reason);
    return null;
  }
}
