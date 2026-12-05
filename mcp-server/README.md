# HišniServis MCP strežnik

MCP ([Model Context Protocol](https://modelcontextprotocol.io)) strežnik, prek katerega kodirni agent (npr. Claude Code) **uporablja** aplikacijo HišniServis: pregleduje odprta popravila, bere profile izvajalcev, oddaja ponudbe in objavlja popravila. Strežnik kliče obstoječi REST API backenda, zato veljajo enaka pravila (JWT, vloge, lastništvo, validacija) kot v spletni aplikaciji. Odločitev: [ADR 0008](../docs/adr/0008-mcp-streznik-za-agenta.md).

- Uradni SDK [`@modelcontextprotocol/sdk`](https://www.npmjs.com/package/@modelcontextprotocol/sdk) (TypeScript SDK, uporabljen iz JavaScripta), validacija argumentov z `zod`.
- Transport `stdio`, teče lokalno; kliče lokalni backend ali nameščeni API na Renderju.

## Poverilnice: račun agenta

Strežnik se prijavi z **ločenim uporabniškim računom agenta** prek obstoječe `POST /api/auth/login`, žeton JWT hrani v pomnilniku in se ob poteku (401) prijavi znova. Poverilnice bere samo iz okoljskih spremenljivk – v repozitoriju jih ni.

| Spremenljivka | Obvezna | Opis |
|---|---|---|
| `HISNISERVIS_API_URL` | ne | Naslov backenda, privzeto `http://localhost:5000` (Render: `https://hisniservis-backend.onrender.com`). |
| `HISNISERVIS_EMAIL` | da | E-pošta računa agenta. |
| `HISNISERVIS_GESLO` | da | Geslo računa agenta. |

Račun agenta ustvarite enkrat, prek obrazca za registracijo ali API-ja. Vloga določa, katero orodje za pisanje deluje (`Izvajalec` → `oddaj_ponudbo`, `Stanovalec` → `objavi_popravilo`):

```bash
curl -X POST "$HISNISERVIS_API_URL/api/auth/register" -H "Content-Type: application/json" -d '{
  "ime": "Agent", "priimek": "MCP", "email": "agent@primer.si", "geslo": "<močno geslo>",
  "telefon": "041000000", "vloga": "Izvajalec",
  "specializacija": "Vodovod", "opis": "Račun kodirnega agenta za MCP."
}'
```

## Zagon

```bash
npm ci --prefix mcp-server
export HISNISERVIS_EMAIL=agent@primer.si HISNISERVIS_GESLO='...'   # npr. v ~/.zshrc ali direnv, ne v repozitorij
npm start --prefix mcp-server          # ročni zagon (stdio; dnevnik na stderr)
npm run inspector --prefix mcp-server  # MCP Inspector v brskalniku za ročno preizkušanje orodij
npm test --prefix mcp-server           # testi (node:test, brez backenda)
```

**S Claude Code:** strežnik je že vpisan v [`.mcp.json`](../.mcp.json) kot `hisniservis` in omogočen v `.claude/settings.json`. Claude Code ga zažene sam (`node mcp-server/src/index.js`) in mu posreduje zgornje okoljske spremenljivke. Spremenljivke nastavite **pred** zagonom `claude`, nato preverite stanje z `/mcp`.

## Orodja

| Orodje | Vrsta | Argumenti (validacija) | Klic API-ja |
|---|---|---|---|
| `seznam_odprtih_popravil` | branje | `kategorija?`, `lokacija?`, `iskanje?` (neprazni nizi), `omejitev` (1–50, privzeto 20) | `GET /api/popravila` |
| `podrobnosti_popravila` | branje | `id` (24 šestnajstiških znakov) | `GET /api/popravila/:id` |
| `moja_popravila` | branje | `status?` (enum statusov) | `GET /api/popravila/moja` |
| `profil_izvajalca` | branje | `id` (ObjectId) | `GET /api/izvajalci/:id` |
| `oddaj_ponudbo` | **pisanje** (Izvajalec) | `popravilo_id` (ObjectId), `cena` (> 0, ≤ 100 000, največ 2 decimalki), `opis` (1–2000 znakov), `predviden_cas` (celo število 1–365) | `POST /api/ponudbe` |
| `objavi_popravilo` | **pisanje** (Stanovalec) | `naslov` (1–120), `kategorija` (1–100), `opis` (1–2000), `lokacija?` (1–200) | `POST /api/popravila` |

Neveljavni argumenti se zavrnejo, preden strežnik pokliče API. Napake backenda (400, 403, 404, 409) agent dobi kot rezultat orodja z `isError: true` in slovenskim sporočilom API-ja, npr. `Napaka API-ja (409): Za to popravilo ste že oddali ponudbo.`

## Viri

| URI | Vsebina |
|---|---|
| `hisniservis://podatkovni-model` | Entitete (Uporabnik, Popravilo, Ponudba), statusi popravila in ponudbe z dovoljenimi prehodi, vloge in pravila za agenta (markdown). |
| `hisniservis://racun` | Kdo je prijavljen (ime, e-pošta, vloga) in katera orodja za pisanje lahko račun uporablja (JSON, sproti iz `GET /api/auth/me`). |

## Primer uporabe z agentom

**Celoten zapis resnične seje Claude Code, ki je strežnik naložil iz `.mcp.json` in sam poklical vir `racun` ter orodji `seznam_odprtih_popravil` in `oddaj_ponudbo`, je v [`primer-seje.md`](primer-seje.md).** Spodaj je povzetek.

Naloga za Claude Code (račun agenta ima vlogo `Izvajalec`):

> *»Prek MCP strežnika hisniservis poišči odprta vodovodna popravila v Mariboru in za najnovejše oddaj ponudbo 85,50 €, rok 1 dan, opis ›Zamenjava kartuše in tesnil.‹«*

Agent pri tem uporabi:

1. vir `hisniservis://racun` → vloga `Izvajalec`, sme uporabiti `oddaj_ponudbo`;
2. `seznam_odprtih_popravil({ kategorija: "Vodovod", lokacija: "Maribor" })` → najde »Pušča pipa v kopalnici« (`6b1403f1…`);
3. `oddaj_ponudbo({ popravilo_id: "6b1403f1…", cena: 85.5, opis: "Zamenjava kartuše in tesnil.", predviden_cas: 1 })`.

Rezultat (izsek iz preverjanja na lokalnem backendu):

```text
### seznam_odprtih_popravil
{ "skupaj_odprtih": 2, "ustreznih": 1,
  "popravila": [ { "id": "6b1403f125274648eb778f6a", "naslov": "Pušča pipa v kopalnici",
                   "kategorija": "Vodovod", "lokacija": "Maribor", "status": "ODPRTO", ... } ] }

### oddaj_ponudbo
{ "message": "Ponudba je bila uspešno oddana.",
  "ponudba": { "id": "6b1403f225274648eb778f6c", "cena": 85.5, "predviden_cas": 1, "status": "ODDANA", ... } }

### oddaj_ponudbo (ponovno za isto popravilo)
Napaka API-ja (409): Za to popravilo ste že oddali ponudbo.
```

Ponudba je nato vidna stanovalcu na strani »Prejete ponudbe« v spletni aplikaciji.

## Struktura

```
mcp-server/
  src/index.js       vstopna točka (stdio, branje okolja)
  src/streznik.js    registracija orodij in virov (zod sheme, opisi)
  src/odjemalec.js   odjemalec REST API-ja (prijava, JWT, ponovna prijava ob 401)
  src/viri.js        besedilo vira podatkovni-model
  test/              node:test + InMemoryTransport, lažen backend
  .env.example       primer okoljskih spremenljivk (brez gesla)
  primer-seje.md     zapis seje Claude Code, ki uporablja ta strežnik
```
