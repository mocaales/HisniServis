import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { NapakaApi } from "./odjemalec.js";
import { PODATKOVNI_MODEL } from "./viri.js";

const STATUSI_POPRAVILA = [
  "ODPRTO",
  "V_TEKU",
  "V_DELU",
  "CAKA_POTRDITEV",
  "ZAKLJUCENO",
];

const idPolje = (kaj) =>
  z
    .string()
    .trim()
    .regex(/^[a-f0-9]{24}$/i, `ID ${kaj} mora biti 24-mestni šestnajstiški niz.`)
    .describe(`ID ${kaj} (MongoDB ObjectId, 24 šestnajstiških znakov).`);

const besedilo = (opis, max) =>
  z.string().trim().min(1, "Polje ne sme biti prazno.").max(max).describe(opis);

const json = (podatki) => ({
  content: [{ type: "text", text: JSON.stringify(podatki, null, 2) }],
});

// Napake API-ja vrne agentu kot rezultat orodja (isError), ne kot izjemo,
// da lahko agent prebere sporočilo backenda in ukrepa.
const varno = (izvedi) => async (argumenti) => {
  try {
    return await izvedi(argumenti);
  } catch (error) {
    const sporocilo =
      error instanceof NapakaApi
        ? `Napaka API-ja${error.status ? ` (${error.status})` : ""}: ${error.message}`
        : `Nepričakovana napaka: ${error.message}`;

    return { isError: true, content: [{ type: "text", text: sporocilo }] };
  }
};

export function ustvariStreznik(odjemalec) {
  const streznik = new McpServer({
    name: "hisniservis",
    version: "1.0.0",
  });

  // ---------- ORODJA ZA BRANJE ----------

  streznik.registerTool(
    "seznam_odprtih_popravil",
    {
      title: "Seznam odprtih popravil",
      description:
        "Vrne odprta popravila (status ODPRTO), ki še sprejemajo ponudbe, najnovejša najprej. " +
        "Neobvezno filtrira po kategoriji, lokaciji ali besedilu v naslovu/opisu (brez razlikovanja velikih črk). " +
        "Uporabi, ko iščeš popravilo, za katerega bi oddal ponudbo.",
      inputSchema: {
        kategorija: besedilo("Kategorija, npr. »Vodovod« ali »Elektrika«.", 100).optional(),
        lokacija: besedilo("Del naziva kraja, npr. »Maribor«.", 100).optional(),
        iskanje: besedilo("Besedilo, ki ga mora vsebovati naslov ali opis.", 200).optional(),
        omejitev: z
          .number()
          .int()
          .min(1)
          .max(50)
          .default(20)
          .describe("Največje število vrnjenih popravil (1–50)."),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    varno(async ({ kategorija, lokacija, iskanje, omejitev }) => {
      const { popravila = [] } = await odjemalec.odprtaPopravila();
      const vsebuje = (vrednost, iskano) =>
        !iskano || (vrednost ?? "").toLowerCase().includes(iskano.toLowerCase());

      const izbrana = popravila.filter(
        (p) =>
          (!kategorija || p.kategorija?.toLowerCase() === kategorija.toLowerCase()) &&
          vsebuje(p.lokacija, lokacija) &&
          (vsebuje(p.naslov, iskanje) || vsebuje(p.opis, iskanje))
      );

      return json({
        skupaj_odprtih: popravila.length,
        ustreznih: izbrana.length,
        popravila: izbrana.slice(0, omejitev),
      });
    })
  );

  streznik.registerTool(
    "podrobnosti_popravila",
    {
      title: "Podrobnosti popravila",
      description:
        "Vrne podrobnosti enega popravila po ID-ju (naslov, opis, kategorija, lokacija, status, datum objave). " +
        "Deluje za popravila v vseh statusih.",
      inputSchema: { id: idPolje("popravila") },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    varno(async ({ id }) => json((await odjemalec.popravilo(id)).popravilo))
  );

  streznik.registerTool(
    "moja_popravila",
    {
      title: "Zgodovina popravil računa agenta",
      description:
        "Vrne zgodovino popravil računa agenta (US-10): za stanovalca popravila, ki jih je objavil, " +
        "za izvajalca popravila, kjer je bila izbrana njegova ponudba. Neobvezno filtrira po statusu.",
      inputSchema: {
        status: z
          .enum(STATUSI_POPRAVILA)
          .optional()
          .describe("Samo popravila s tem statusom."),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    varno(async ({ status }) => {
      const { popravila = [] } = await odjemalec.mojaPopravila();
      const izbrana = status ? popravila.filter((p) => p.status === status) : popravila;
      return json({ stevilo: izbrana.length, popravila: izbrana });
    })
  );

  streznik.registerTool(
    "profil_izvajalca",
    {
      title: "Profil izvajalca",
      description:
        "Vrne javni profil izvajalca (US-13): ime, specializacijo, opis storitev, število zaključenih popravil " +
        "in kontakt (račun agenta je prijavljen, zato je kontakt viden).",
      inputSchema: { id: idPolje("izvajalca") },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    varno(async ({ id }) => json((await odjemalec.profilIzvajalca(id)).izvajalec))
  );

  // ---------- ORODJA ZA PISANJE ----------

  streznik.registerTool(
    "oddaj_ponudbo",
    {
      title: "Oddaj ponudbo",
      description:
        "Odda ponudbo za odprto popravilo v imenu računa agenta. Zahteva vlogo Izvajalec. " +
        "Za isto popravilo je mogoča samo ena ponudba. Pred klicem preveri, da je popravilo ODPRTO.",
      inputSchema: {
        popravilo_id: idPolje("popravila"),
        cena: z
          .number()
          .positive("Cena mora biti večja od 0.")
          .max(100000)
          .refine(
            (cena) => Math.abs(cena * 100 - Math.round(cena * 100)) < 1e-9,
            "Cena ima lahko največ 2 decimalki."
          )
          .describe("Cena v EUR z DDV, npr. 120 ali 89.90."),
        opis: besedilo("Kaj ponudba vključuje (material, delo).", 2000),
        predviden_cas: z
          .number()
          .int("Predviden čas mora biti celo število dni.")
          .min(1)
          .max(365)
          .describe("Predviden čas izvedbe v dneh."),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    varno(async ({ popravilo_id, cena, opis, predviden_cas }) => {
      const odgovor = await odjemalec.oddajPonudbo({
        popravilo: popravilo_id,
        cena,
        opis,
        predviden_cas,
      });
      return json({ message: odgovor.message, ponudba: odgovor.ponudba });
    })
  );

  streznik.registerTool(
    "objavi_popravilo",
    {
      title: "Objavi popravilo",
      description:
        "Objavi novo hišno popravilo v imenu računa agenta (brez fotografije). Zahteva vlogo Stanovalec. " +
        "Popravilo dobi status ODPRTO in je takoj vidno izvajalcem.",
      inputSchema: {
        naslov: besedilo("Kratek naslov, npr. »Pušča pipa v kopalnici«.", 120),
        kategorija: besedilo("Kategorija, npr. »Vodovod«, »Elektrika«, »Mizarstvo«.", 100),
        opis: besedilo("Podroben opis težave.", 2000),
        lokacija: besedilo("Kraj ali naslov.", 200).optional(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    varno(async (argumenti) => {
      const odgovor = await odjemalec.objaviPopravilo(argumenti);
      return json({ message: odgovor.message, popravilo: odgovor.popravilo });
    })
  );

  // ---------- VIRI ----------

  streznik.registerResource(
    "podatkovni-model",
    "hisniservis://podatkovni-model",
    {
      title: "Podatkovni model in poslovna pravila",
      description:
        "Entitete (Uporabnik, Popravilo, Ponudba), statusi in dovoljeni prehodi, vloge in omejitve API-ja.",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: "text/markdown", text: PODATKOVNI_MODEL }],
    })
  );

  streznik.registerResource(
    "racun",
    "hisniservis://racun",
    {
      title: "Račun agenta",
      description:
        "Kdo je prijavljen (ime, e-pošta, vloga) in katera orodja za pisanje lahko ta račun uporablja.",
      mimeType: "application/json",
    },
    async (uri) => {
      const { uporabnik } = await odjemalec.jaz();
      const orodja = {
        Izvajalec: ["oddaj_ponudbo"],
        Stanovalec: ["objavi_popravilo"],
      };

      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(
              {
                ime: `${uporabnik.ime} ${uporabnik.priimek}`,
                email: uporabnik.email,
                vloga: uporabnik.vloga,
                orodja_za_pisanje: orodja[uporabnik.vloga] ?? [],
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  return streznik;
}
