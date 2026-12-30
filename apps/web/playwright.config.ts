import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env.CI);
const server =
  process.env.PORTFOLIO_TEST_DATABASE_SERVER ?? "portfolio:local-development-only@localhost:5432";

/**
 * Runs against a production build. PostgreSQL must be running and `pnpm build` done.
 * The API starts on its own database, recreated with the synthetic seed, so that
 * development content is never replaced.
 */
export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: isCI,
  retries: 0,
  reporter: isCI ? "github" : "list",
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"], testIgnore: "admin.spec.ts" },
    { name: "mobile", use: devices["Pixel 7"], testIgnore: "admin.spec.ts" },
    {
      // Changes the content that the others read, so it runs after them.
      name: "admin",
      use: devices["Desktop Chrome"],
      testMatch: "admin.spec.ts",
      dependencies: ["desktop", "mobile"],
    },
  ],
  webServer: [
    {
      command:
        "uv run --project ../api python ../api/tests/prepare_e2e_database.py && " +
        "uv run --project ../api uvicorn --factory portfolio_api.main:create_app --port 8100",
      url: "http://localhost:8100/health/ready",
      env: {
        PORTFOLIO_ENVIRONMENT: "ci",
        PORTFOLIO_DATABASE_URL: `postgresql+psycopg://${server}/portfolio_e2e`,
        PORTFOLIO_MEDIA_DIRECTORY: path.join(os.tmpdir(), "portfolio-e2e-media"),
      },
    },
    {
      // The data cache outlives the server, and the database above is new on every run.
      command: "rm -rf .next/standalone/apps/web/.next/cache && pnpm start",
      url: "http://localhost:3100",
      env: {
        API_BASE_URL: "http://localhost:8100",
        PORT: "3100",
        HOSTNAME: "localhost",
        // What Vercel sets on the live site, which is the only one that search engines may list.
        VERCEL_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "portfolio.example",
        GOOGLE_SITE_VERIFICATION: "synthetic-verification",
      },
    },
  ],
});
