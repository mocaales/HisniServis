import { test, expect } from "@playwright/test";
import { API } from "./pomocniki.js";

test("okolje E2E: backend z bazo v pomnilniku in prijavna stran", async ({ page, request }) => {
  const zdravje = await (await request.get(`${API}/api/health`)).json();
  expect(zdravje.database).toBe("Povezana");
  expect(zdravje.databaseMode).toBe("local");
  await page.goto("/login");
  await expect(page.getByLabel("E-poštni naslov")).toBeVisible();
});
