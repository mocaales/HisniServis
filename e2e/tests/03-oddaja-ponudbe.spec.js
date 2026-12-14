import { test, expect } from "@playwright/test";
import { objaviPopraviloPrekApi, prijaviVUi, registrirajPrekApi } from "./pomocniki.js";

test.describe("Oddaja ponudbe (US-03, US-04, US-05)", () => {
  test("izvajalec najde popravilo in odda ponudbo, ki jo stanovalec vidi po osvežitvi", async ({ context, request }) => {
    const stanovalec = await registrirajPrekApi(request, { vloga: "Stanovalec" });
    const izvajalec = await registrirajPrekApi(request, { vloga: "Izvajalec", ime: "Marko" });
    const popravilo = await objaviPopraviloPrekApi(request, stanovalec.token);

    const izvajalcevaStran = await context.newPage();
    await prijaviVUi(izvajalcevaStran, izvajalec);
    await izvajalcevaStran.getByLabel("Išči popravila").fill(popravilo.naslov);
    await izvajalcevaStran
      .locator("article.pp-repair-card", { hasText: popravilo.naslov })
      .getByRole("button", { name: /Podrobnosti/ })
      .click();

    await expect(izvajalcevaStran).toHaveURL(new RegExp(`/popravila/${popravilo.id}$`));
    await izvajalcevaStran.getByRole("button", { name: "+ Oddaj ponudbo" }).click();
    await izvajalcevaStran.getByLabel("Cena ponudbe (€)").fill("185");
    await izvajalcevaStran.getByLabel("Predviden čas izvedbe (dni)").fill("3");
    await izvajalcevaStran.getByLabel("Opis ponudbe").fill("Zamenjam tesnilo in ventil.");
    await izvajalcevaStran.getByRole("button", { name: "Pošlji ponudbo" }).click();
    await expect(izvajalcevaStran.getByText(/ponudba že\s+oddana/)).toBeVisible();

    const stanovalcevaStran = await context.newPage();
    await prijaviVUi(stanovalcevaStran, stanovalec);
    await stanovalcevaStran.goto("/stanovalec/ponudbe");
    await stanovalcevaStran.reload();

    const ponudba = stanovalcevaStran.locator("article", { hasText: popravilo.naslov });
    await expect(ponudba).toBeVisible();
    await expect(ponudba.locator(".pr-status")).toHaveText("ODDANA");
    await expect(ponudba).toContainText("Marko Mojster");
    await expect(ponudba).toContainText("185");
    await expect(ponudba).toContainText("3 dni");
  });
});
