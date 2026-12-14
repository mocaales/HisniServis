import { test, expect } from "@playwright/test";
import { prijaviVUi, registrirajPrekApi } from "./pomocniki.js";

test.describe("Objava popravila (US-02, US-03)", () => {
  test("stanovalec objavi popravilo in ga po osvežitvi najde med razpoložljivimi", async ({ page, request }) => {
    const stanovalec = await registrirajPrekApi(request, { vloga: "Stanovalec" });
    const naslov = `Pušča radiator ${Date.now()}`;

    await prijaviVUi(page, stanovalec);
    await page.getByRole("link", { name: "Objavi popravilo", exact: true }).click();
    await expect(page).toHaveURL(/\/stanovalec\/objavi$/);

    await page.getByLabel("Naslov popravila").fill(naslov);
    await page.getByLabel("Kategorija").selectOption("Ogrevanje");
    await page.getByLabel("Lokacija popravila").selectOption("Maribor");
    await page.getByLabel("Opis težave").fill("Radiator v dnevni sobi pušča ob ventilu.");
    await page.getByRole("button", { name: "Objavi popravilo" }).click();
    await expect(page.getByText("Popravilo je bilo uspešno objavljeno!")).toBeVisible();

    await page.goto("/popravila");
    await page.reload();
    await page.getByLabel("Išči popravila").fill(naslov);

    const kartica = page.locator("article.pp-repair-card", { hasText: naslov });
    await expect(kartica).toBeVisible();
    await expect(kartica.locator(".pp-status")).toHaveText("V_TEKU");
    await expect(kartica).toContainText("Ogrevanje");
    await expect(kartica).toContainText("Maribor");
    await expect(kartica.getByRole("button", { name: "Uredi" })).toBeVisible();
  });
});
