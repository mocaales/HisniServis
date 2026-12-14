import { test, expect } from "@playwright/test";
import { GESLO, unikatenEmail } from "./pomocniki.js";

test.describe("Registracija in prijava (US-01)", () => {
  test("nov stanovalec se registrira, prijavi in ostane prijavljen po osvežitvi", async ({ page }) => {
    const email = unikatenEmail("registracija");

    await page.goto("/register");
    await page.getByLabel("Ime", { exact: true }).fill("Ana");
    await page.getByLabel("Priimek").fill("Novak");
    await page.getByLabel("E-poštni naslov").fill(email);
    await page.getByLabel("Telefonska številka").fill("041123456");
    await page.getByLabel("Geslo", { exact: true }).fill(GESLO);
    await page.getByLabel("Registrirajte se kot").selectOption("Stanovalec");
    await page.getByRole("button", { name: "Registriraj se" }).click();
    await expect(page.getByText(/uspešn/i)).toBeVisible();

    await page.goto("/login");
    await page.getByLabel("E-poštni naslov").fill(email);
    await page.getByLabel("Geslo", { exact: true }).fill(GESLO);
    await page.getByRole("button", { name: "Prijavi se" }).click();

    await expect(page).toHaveURL(/\/popravila$/);
    await expect(page.getByText("Ana · Stanovalec")).toBeVisible();

    await page.reload();
    await expect(page).toHaveURL(/\/popravila$/);
    await expect(page.getByText("Ana · Stanovalec")).toBeVisible();

    await page.getByRole("button", { name: "Odjava" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/zgodovina");
    await expect(page).toHaveURL(/\/login$/);
  });
});
