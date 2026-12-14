# Skladnost PR #8 – feat: MCP strežnik za uporabo aplikacije prek agenta

> Preizkus skilla `preverjanje-skladnosti` (`.claude/skills/preverjanje-skladnosti/SKILL.md`) na spremembah iz PR #8 (merge `69ce0d9`), 2026-12-14.

**Povzetek:** PR doda MCP strežnik `mcp-server/` (6 orodij, 2 vira), konfiguracijo v `.mcp.json` in `.claude/settings.json`, ADR 0008 ter dokumentacijo. Spremembe so primerjane z ADR 0002, 0006, 0007, 0008, US-04, US-13, specifikacijo `002-profil-izvajalca`, `docs/03-podatkovni-model.md`, `docs/04-arhitektura-in-tehnoloski-sklad.md` in `AGENTS.md`. Glavna odločitev ADR 0008 (strežnik nad REST API z uradnim SDK, ločen račun agenta, poverilnice samo v okolju, `node:test`) je upoštevana; najdena so **3 neskladja** in **2 nejasnosti** (1× zastarela dokumentacija).

| # | Mesto v kodi | Zahteva / ADR | Odstopanje | Predlagani popravek | Status |
|---|---|---|---|---|---|
| 1 | `mcp-server/src/streznik.js:155`, `:166` | ADR 0008 – Posledice: »poslovna pravila se ne podvajajo – backend ostane edini vir resnice«; US-04 kriterij 2 | Orodje `oddaj_ponudbo` uvaja lastni pravili, ki jih backend in US-04 nimata: cena ≤ 100 000 € in predviden čas ≤ 365 dni. Agent zato ne more oddati ponudbe, ki bi jo spletna aplikacija sprejela. | Odstrani `.max(100000)` in `.max(365)` iz zod sheme ali pravili najprej dodaj v US-04 in backend (`backend/routes/ponudbe.js`) ter ju pokrij s testom. | NESKLADJE |
| 2 | `mcp-server/package.json:18` | `AGENTS.md` – »Node.js 24 (enako kot CI)«; ADR 0008 – »projekt je v celoti v JavaScriptu (Node.js 24 …)« | `engines.node` je `>=20`, kar dovoljuje različico, ki je projekt ne podpira in ni preizkušena v CI. | Nastavi `"node": ">=24"`. | NESKLADJE |
| 3 | `docs/04-arhitektura-in-tehnoloski-sklad.md` (ni spremenjen) | Skill `pisanje-adr`, korak 5: »Če odločitev vpliva na sklad, posodobi `docs/04-…` in seznam tehnologij v `README.md`« | ADR 0008 v sklad doda `@modelcontextprotocol/sdk`, `zod` in tretji npm projekt; README je posodobljen, dokument arhitekture pa ne omenja MCP strežnika. | V `docs/04` dodaj razdelek »MCP strežnik« (komponenta, SDK, povezava na ADR 0008) in vrstico v tabelo tehnologij. | NESKLADJE |
| 4 | `mcp-server/src/viri.js:18` | `docs/03-podatkovni-model.md` (entiteta POPRAVILO) | Vir `hisniservis://podatkovni-model` navaja polje `lokacija`, ki ga ima koda (`backend/models/Popravilo.js:39`), dokument podatkovnega modela pa ne. Koda ima prednost – zastarel je dokument. | Dopolni ER diagram v `docs/03` s poljem `lokacija` (neobvezno). | NEJASNO – dokumentacija zastarela |
| 5 | `mcp-server/src/viri.js:44` | US-13 kriterij 2 proti spec `002-profil-izvajalca` Z-3 | Vir pravi »kontakt samo prijavljenim (US-13)«. US-13 zahteva »kontakte, ki jih je izvajalec dovolil objaviti«, spec 002 pa to zavestno poenostavi na »samo prijavljenim«. Vir je skladen s spec, a se sklicuje na US-13, ki pravi drugače. | V viru se sklicuj na »spec 002, Z-3«; v US-13 dodaj opombo o odločitvi iz spec 002. | NEJASNO |

**Skladno (brez vpisa):** strežnik kliče samo REST API (ADR 0007, 0008), JWT v glavi `Authorization` (ADR 0004), poverilnice samo v okolju in `.env.example` brez gesla, npm z `package-lock.json` (ADR 0006), testi z `node:test` brez razvojnih odvisnosti (ADR 0008), statusi popravila in ponudbe v viru ustrezajo modelom, `AGENTS.md` in README posodobljena.

**Opomba:** ADR 0008 v »Posledice« navaja, da `mcp-server/` »obstoječi cevovod CI še ne preverja«. To je od PR #9 zastarelo. Sprejetih ADR ne spreminjamo, zato naj to zajame naslednji ADR, ki spreminja cevovod (ADR 0009).

**Pregledani dokumenti:** `docs/adr/0002`, `0006`, `0007`, `0008`; `docs/03-podatkovni-model.md`; `docs/04-arhitektura-in-tehnoloski-sklad.md`; `docs/05-uporabniske-zgodbe.md` (US-04, US-13); `docs/specs/002-profil-izvajalca/spec.md`; `AGENTS.md`; `.claude/skills/pisanje-adr/SKILL.md`; diff PR #8.

**Ustvarjeni issueji** (oznaka `skladnost`):
- #11 – neskladje 1 (omejitve cene in časa v `oddaj_ponudbo`)
- #12 – neskladje 2 (`engines.node`)
- #13 – neskladje 3 (`docs/04` brez MCP strežnika)
- #14 – nejasnosti 4 in 5 (dokumentacija)
