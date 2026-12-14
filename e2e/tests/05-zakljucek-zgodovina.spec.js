import { test, expect } from "@playwright/test";
import {
  izberiPonudboPrekApi,
  objaviPopraviloPrekApi,
  oddajPonudboPrekApi,
  prijaviVUi,
  registrirajPrekApi
} from "./pomocniki.js";

test.describe("Zaključek popravila in zgodovina (US-08, US-10)", () => {
  test("izvajalec opravi delo, stanovalec potrdi zaključek in popravilo je v zgodovini", async ({ context, request }) => {
    const stanovalec = await registrirajPrekApi(request, { vloga: "Stanovalec" });
    const izvajalec = await registrirajPrekApi(request, { vloga: "Izvajalec" });
    const popravilo = await objaviPopraviloPrekApi(request, stanovalec.token);
    const ponudba = await oddajPonudboPrekApi(request, izvajalec.token, popravilo.id);
    await izberiPonudboPrekApi(request, stanovalec.token, ponudba.id);

    const izvajalcevaStran = await context.newPage();
    izvajalcevaStran.on("dialog", (dialog) => dialog.accept());
    await prijaviVUi(izvajalcevaStran, izvajalec);
    await izvajalcevaStran.goto("/izvajalec/ponudbe");
    const kartica = izvajalcevaStran.locator("article", { hasText: popravilo.naslov });
    await kartica.getByRole("button", { name: "▶ Začni delo" }).click();
    await expect(kartica.locator(".ps-status-badge")).toHaveText("V_DELU");
    await kartica.getByRole("button", { name: "✓ Označi delo kot končano" }).click();
    await expect(kartica.locator(".ps-status-badge")).toHaveText("CAKA_POTRDITEV");

    const stanovalcevaStran = await context.newPage();
    stanovalcevaStran.on("dialog", (dialog) => dialog.accept());
    await prijaviVUi(stanovalcevaStran, stanovalec);
    await stanovalcevaStran.goto("/stanovalec/ponudbe");
    const prejeta = stanovalcevaStran.locator("article", { hasText: popravilo.naslov });
    await prejeta.getByRole("button", { name: "✓ Potrdi zaključek" }).click();
    await expect(prejeta.locator(".pr-repair-status-badge")).toHaveText("Zaključeno");

    await stanovalcevaStran.goto("/zgodovina");
    await stanovalcevaStran.reload();
    const vrstica = stanovalcevaStran.getByRole("row", { name: new RegExp(popravilo.naslov) });
    await expect(vrstica).toBeVisible();
    await expect(vrstica).toContainText("Zaključeno");
  });
});
