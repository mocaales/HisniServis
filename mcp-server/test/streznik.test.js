import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { OdjemalecApi, preberiNastavitve } from "../src/odjemalec.js";
import { ustvariStreznik } from "../src/streznik.js";

const ID_POPRAVILA = "6b14016e35f784cd29bec21c";
const ID_IZVAJALCA = "6b14016e35f784cd29bec21d";

const odprta = [
  { id: "a1", naslov: "Pušča pipa", kategorija: "Vodovod", lokacija: "Maribor", opis: "Kopalnica", status: "ODPRTO" },
  { id: "a2", naslov: "Iskri vtičnica", kategorija: "Elektrika", lokacija: "Ljubljana", opis: "Kuhinja", status: "ODPRTO" },
  { id: "a3", naslov: "Zamašen odtok", kategorija: "Vodovod", lokacija: "Ljubljana", opis: "Pipa v kuhinji", status: "ODPRTO" },
];

const odgovor = (status, telo) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => telo,
});

// Lažen backend: beleži klice, odgovore določi test po "METODA pot".
function lazniBackend(poti = {}) {
  const klici = [];
  let stevecPrijav = 0;

  const fetch = async (url, moznosti = {}) => {
    const pot = new URL(url).pathname;
    const metoda = moznosti.method ?? "GET";
    klici.push({ metoda, pot, glave: moznosti.headers ?? {}, telo: moznosti.body });

    if (pot === "/api/auth/login") {
      stevecPrijav += 1;
      return odgovor(200, { token: `zeton-${stevecPrijav}`, uporabnik: { vloga: "Izvajalec" } });
    }

    const odziv = poti[`${metoda} ${pot}`];
    if (!odziv) return odgovor(404, { message: "Ni najdeno." });
    return typeof odziv === "function" ? odziv(moznosti) : odgovor(...odziv);
  };

  return { fetch, klici, prijave: () => stevecPrijav };
}

async function povezi(backend) {
  const odjemalecApi = new OdjemalecApi(
    { apiUrl: "http://api.test", email: "agent@primer.si", geslo: "Geslo1234" },
    backend.fetch
  );
  const streznik = ustvariStreznik(odjemalecApi);
  const [transportOdjemalca, transportStreznika] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test", version: "1.0.0" });

  await Promise.all([
    streznik.connect(transportStreznika),
    client.connect(transportOdjemalca),
  ]);

  return client;
}

const besedilo = (rezultat) => rezultat.content[0].text;

// SDK neveljavne argumente zavrne z napako ali z rezultatom isError – sprejmemo oboje.
async function poklici(client, name, args) {
  try {
    return await client.callTool({ name, arguments: args });
  } catch (error) {
    return { isError: true, content: [{ type: "text", text: error.message }] };
  }
}

describe("MCP strežnik HišniServis", () => {
  let backend;
  let client;

  beforeEach(async () => {
    backend = lazniBackend({
      "GET /api/popravila": [200, { popravila: odprta }],
      [`GET /api/popravila/${ID_POPRAVILA}`]: [200, { popravilo: { id: ID_POPRAVILA, status: "ODPRTO" } }],
      "GET /api/popravila/moja": [200, { popravila: [{ id: "m1", status: "ZAKLJUCENO" }, { id: "m2", status: "V_DELU" }] }],
      [`GET /api/izvajalci/${ID_IZVAJALCA}`]: [200, { izvajalec: { id: ID_IZVAJALCA, ime: "Marko" } }],
      "GET /api/auth/me": [200, { uporabnik: { ime: "Agent", priimek: "MCP", email: "agent@primer.si", vloga: "Izvajalec" } }],
      "POST /api/ponudbe": [201, { message: "Ponudba je bila uspešno oddana.", ponudba: { id: "p1" } }],
    });
    client = await povezi(backend);
  });

  it("ponuja 6 orodij (branje in pisanje) z opisi in shemami ter 2 vira", async () => {
    const { tools } = await client.listTools();
    const { resources } = await client.listResources();

    assert.deepEqual(tools.map((t) => t.name).sort(), [
      "moja_popravila",
      "objavi_popravilo",
      "oddaj_ponudbo",
      "podrobnosti_popravila",
      "profil_izvajalca",
      "seznam_odprtih_popravil",
    ]);
    for (const orodje of tools) {
      assert.ok(orodje.description.length > 40, `${orodje.name} nima opisa`);
      assert.equal(orodje.inputSchema.type, "object");
    }
    assert.deepEqual(
      tools.find((t) => t.name === "oddaj_ponudbo").inputSchema.required.sort(),
      ["cena", "opis", "popravilo_id", "predviden_cas"]
    );
    assert.deepEqual(resources.map((r) => r.uri).sort(), [
      "hisniservis://podatkovni-model",
      "hisniservis://racun",
    ]);
  });

  it("seznam odprtih popravil filtrira po kategoriji, lokaciji in besedilu brez prijave", async () => {
    const rezultat = await poklici(client, "seznam_odprtih_popravil", {
      kategorija: "vodovod",
      lokacija: "ljubljana",
      iskanje: "PIPA",
    });

    const podatki = JSON.parse(besedilo(rezultat));
    assert.equal(podatki.skupaj_odprtih, 3);
    assert.deepEqual(podatki.popravila.map((p) => p.id), ["a3"]);
    assert.equal(backend.prijave(), 0);
  });

  it("oddaj_ponudbo se prijavi in pošlje JSON z žetonom agenta", async () => {
    const rezultat = await poklici(client, "oddaj_ponudbo", {
      popravilo_id: ID_POPRAVILA,
      cena: 89.9,
      opis: "Zamenjava tesnila",
      predviden_cas: 2,
    });

    assert.equal(rezultat.isError, undefined);
    assert.match(besedilo(rezultat), /uspešno oddana/);
    const klic = backend.klici.find((k) => k.pot === "/api/ponudbe");
    assert.equal(klic.glave.Authorization, "Bearer zeton-1");
    assert.deepEqual(JSON.parse(klic.telo), {
      popravilo: ID_POPRAVILA,
      cena: 89.9,
      opis: "Zamenjava tesnila",
      predviden_cas: 2,
    });
  });

  it("zavrne neveljavne argumente, preden pokliče API", async () => {
    const primeri = [
      ["podrobnosti_popravila", { id: "ni-id" }],
      ["oddaj_ponudbo", { popravilo_id: ID_POPRAVILA, cena: 0, opis: "x", predviden_cas: 1 }],
      ["oddaj_ponudbo", { popravilo_id: ID_POPRAVILA, cena: 10.123, opis: "x", predviden_cas: 1 }],
      ["oddaj_ponudbo", { popravilo_id: ID_POPRAVILA, cena: 10, opis: "  ", predviden_cas: 1 }],
      ["oddaj_ponudbo", { popravilo_id: ID_POPRAVILA, cena: 10, opis: "x", predviden_cas: 1.5 }],
      ["moja_popravila", { status: "NEZNAN" }],
      ["objavi_popravilo", { naslov: "Pipa", opis: "Pušča" }],
    ];

    for (const [ime, argumenti] of primeri) {
      const rezultat = await poklici(client, ime, argumenti);
      assert.equal(rezultat.isError, true, `${ime} ${JSON.stringify(argumenti)}`);
    }
    assert.equal(backend.klici.length, 0);
  });

  it("napako backenda vrne agentu kot isError s sporočilom API-ja", async () => {
    backend = lazniBackend({
      "POST /api/popravila": [403, { message: "Nimate ustrezne vloge za dostop." }],
    });
    client = await povezi(backend);

    const rezultat = await poklici(client, "objavi_popravilo", {
      naslov: "Pušča pipa",
      kategorija: "Vodovod",
      opis: "Pipa v kopalnici pušča.",
    });

    assert.equal(rezultat.isError, true);
    assert.equal(besedilo(rezultat), "Napaka API-ja (403): Nimate ustrezne vloge za dostop.");
  });

  it("ob poteklem žetonu (401) se prijavi znova in ponovi zahtevo", async () => {
    let poskus = 0;
    backend = lazniBackend({
      "GET /api/popravila/moja": () => {
        poskus += 1;
        return poskus === 1
          ? odgovor(401, { message: "Neveljaven ali potekel JWT žeton." })
          : odgovor(200, { popravila: [{ id: "m1", status: "V_DELU" }] });
      },
    });
    client = await povezi(backend);

    const rezultat = await poklici(client, "moja_popravila", {});

    assert.equal(JSON.parse(besedilo(rezultat)).stevilo, 1);
    assert.equal(backend.prijave(), 2);
  });

  it("moja_popravila filtrira po statusu, profil_izvajalca in podrobnosti vrneta podatke", async () => {
    const moja = JSON.parse(besedilo(await poklici(client, "moja_popravila", { status: "ZAKLJUCENO" })));
    const profil = JSON.parse(besedilo(await poklici(client, "profil_izvajalca", { id: ID_IZVAJALCA })));
    const popravilo = JSON.parse(besedilo(await poklici(client, "podrobnosti_popravila", { id: ID_POPRAVILA })));

    assert.deepEqual(moja, { stevilo: 1, popravila: [{ id: "m1", status: "ZAKLJUCENO" }] });
    assert.equal(profil.ime, "Marko");
    assert.equal(popravilo.status, "ODPRTO");
  });

  it("vira vrneta podatkovni model in vlogo računa agenta", async () => {
    const model = await client.readResource({ uri: "hisniservis://podatkovni-model" });
    const racun = await client.readResource({ uri: "hisniservis://racun" });

    assert.match(model.contents[0].text, /CAKA_POTRDITEV/);
    assert.deepEqual(JSON.parse(racun.contents[0].text), {
      ime: "Agent MCP",
      email: "agent@primer.si",
      vloga: "Izvajalec",
      orodja_za_pisanje: ["oddaj_ponudbo"],
    });
  });
});

describe("Nastavitve iz okolja", () => {
  it("brez poverilnic javi, katere spremenljivke manjkajo", () => {
    assert.throws(
      () => preberiNastavitve({}),
      /HISNISERVIS_EMAIL, HISNISERVIS_GESLO/
    );
  });

  it("odstrani končno poševnico in privzame lokalni backend", () => {
    assert.equal(
      preberiNastavitve({ HISNISERVIS_EMAIL: "a@b.si", HISNISERVIS_GESLO: "x", HISNISERVIS_API_URL: "https://api.test/" }).apiUrl,
      "https://api.test"
    );
    assert.equal(
      preberiNastavitve({ HISNISERVIS_EMAIL: "a@b.si", HISNISERVIS_GESLO: "x" }).apiUrl,
      "http://localhost:5000"
    );
  });
});
