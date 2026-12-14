import { test, expect } from "@playwright/test";
import {
  objaviPopraviloPrekApi,
  oddajPonudboPrekApi,
  prijaviVUi,
  registrirajPrekApi
} from "./pomocniki.js";

test.describe("Izbira ponudbe (US-05, US-06)", () => {
  test("stanovalec izbere ponudbo, po osvežitvi je sprejeta in izvajalec jo vidi med potrjenimi", async ({ context, request }) => {
    const stanovalec = await registrirajPrekApi(request, { vloga: "Stanovalec" });
    const izvajalec = await registrirajPrekApi(request, { vloga: "Izvajalec", ime: "Luka" });
    const popravilo = await objaviPopraviloPrekApi(request, stanovalec.token);
    await oddajPonudboPrekApi(request, izvajalec.token, popravilo.id, { cena: 140 });

    const stran = await context.newPage();
    stran.on("dialog", (dialog) => dialog.accept());
    await prijaviVUi(stran, stanovalec);
    await stran.goto("/stanovalec/ponudbe");

    const ponudba = stran.locator("article", { hasText: popravilo.naslov });
    await ponudba.getByRole("button", { name: "Izberi ponudbo" }).click();
    await expect(ponudba.locator(".pr-status")).toHaveText("SPREJETA");

    await stran.reload();
    const poOsvezitvi = stran.locator("article", { hasText: popravilo.naslov });
    await expect(poOsvezitvi.locator(".pr-status")).toHaveText("SPREJETA");
    await expect(poOsvezitvi.locator(".pr-repair-status-badge")).toHaveText("V teku");

    const izvajalcevaStran = await context.newPage();
    await prijaviVUi(izvajalcevaStran, izvajalec);
    await izvajalcevaStran.goto("/izvajalec/ponudbe");
    const potrjena = izvajalcevaStran.locator("article", { hasText: popravilo.naslov });
    await expect(potrjena).toBeVisible();
    await expect(potrjena.locator(".ps-status-badge")).toHaveText("V_TEKU");
  });
});
