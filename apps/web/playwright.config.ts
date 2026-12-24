import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env.CI);

/** Runs against a production build. PostgreSQL must be running and `pnpm build` done. */
export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: isCI,
  retries: 0,
  reporter: isCI ? "github" : "list",
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 7"] },
  ],
  webServer: [
    {
      command:
        "uv run --project ../api uvicorn --factory portfolio_api.main:create_app --port 8100",
      url: "http://localhost:8100/health/ready",
      env: {
        PORTFOLIO_ENVIRONMENT: "ci",
        PORTFOLIO_DATABASE_URL:
          process.env.PORTFOLIO_DATABASE_URL ??
          "postgresql+psycopg://portfolio:local-development-only@localhost:5432/portfolio",
      },
    },
    {
      command: "pnpm start",
      url: "http://localhost:3100",
      env: { API_BASE_URL: "http://localhost:8100", PORT: "3100", HOSTNAME: "localhost" },
    },
  ],
});
