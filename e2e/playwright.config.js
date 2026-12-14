import { defineConfig, devices } from "@playwright/test";

const BACKEND_URL = "http://localhost:5051";
const FRONTEND_URL = "http://localhost:5174";
const vCi = Boolean(process.env.CI);

export default defineConfig({
  testDir: "tests",
  // Testi si delijo eno bazo, zato tečejo zaporedno; vsak ustvari svoje uporabnike.
  workers: 1,
  fullyParallel: false,
  forbidOnly: vCi,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ["html", { open: "never" }],
    ["json", { outputFile: "test-results/rezultati.json" }],
    ...(vCi ? [["github"]] : [])
  ],
  use: {
    baseURL: FRONTEND_URL,
    video: "retain-on-failure",
    trace: "retain-on-failure",
    screenshot: "only-on-failure"
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } }
  ],
  webServer: [
    {
      command: "node zagon-backenda.js",
      url: `${BACKEND_URL}/api/health`,
      timeout: 180_000,
      reuseExistingServer: false,
      stdout: "pipe"
    },
    {
      command: "npm run dev --prefix ../frontend -- --port 5174 --strictPort",
      url: FRONTEND_URL,
      timeout: 120_000,
      reuseExistingServer: false,
      env: { VITE_API_URL: BACKEND_URL }
    }
  ]
});
