# HišniServis

[![CI/CD](https://github.com/mocaales/HisniServis/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/mocaales/HisniServis/actions/workflows/ci-cd.yml)

**Nameščena aplikacija:** [hisniservis-frontend.onrender.com](https://hisniservis-frontend.onrender.com) · API: [hisniservis-backend.onrender.com/api/health](https://hisniservis-backend.onrender.com/api/health)

## Opis projekta

HišniServis je spletna aplikacija, ki povezuje stanovalce z izvajalci hišnih popravil. Stanovalcem omogoča objavo popravil, prejemanje in primerjavo ponudb ter izbiro izvajalca. Izvajalci lahko iščejo objavljena popravila in oddajajo ponudbe, administrator pa skrbi za upravljanje in moderiranje platforme.

## Uporabljene tehnologije

- **Frontend:** React, Vite
- **Backend:** Node.js, Express
- **Podatkovna baza:** MongoDB
- **Dostop do podatkovne baze:** Mongoose
- **Avtentikacija:** JSON Web Tokens (JWT)
- **Zgoščevanje gesel:** bcrypt
- **Paketni upravljalnik:** npm
- **Testiranje:** Vitest, Testing Library, Supertest, Playwright (E2E)
- **Analiza kode:** ESLint, MegaLinter (JSCPD, Semgrep, Trivy), NVIDIA SkillSpector (skilli in MCP)
- **Razvojna orodja:** Visual Studio Code, Git, GitHub

## CI/CD cevovod

Cevovod [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) (GitHub Actions) se zažene ob vsakem pull requestu v `main` in ob vsakem pushu na `main`. Spremembe se razvijajo v ločenih vejah in v `main` združujejo prek pull requestov; veja `main` zahteva uspešne preverbe `lint`, `build`, `test`, `e2e` in `megalinter`. Rezultati E2E, MegaLinterja in pregleda agenta so objavljeni kot komentarji na PR.

| Faza | Kaj naredi |
|---|---|
| **lint** | ESLint za frontend (`frontend/eslint.config.js`) in backend (`backend/eslint.config.js`). Vsaka napaka ali opozorilo podre job. |
| **build** | Zgradi frontend (`vite build`, URL backenda iz spremenljivke `VITE_API_URL`) in pripravi paket backenda s produkcijskimi odvisnostmi. Odvisnosti npm so predpomnjene (`actions/setup-node`, `cache: npm`). Rezultata sta artefakta `frontend-dist` in `backend-dist`. |
| **test** | Vitest za frontend (Testing Library, 20 testov) in backend (Supertest + MongoDB v pomnilniku, 32 testov). Poročilo o pokritosti je artefakt `coverage-report`, povzetek pa je v povzetku zagona. Binarka MongoDB je predpomnjena (`actions/cache`). |
| **e2e** | Pet E2E testov s Playwright (`e2e/`): registracija in prijava, objava popravila, oddaja ponudbe, izbira ponudbe, zaključek in zgodovina. Playwright sam zažene MongoDB v pomnilniku, backend in frontend. Ob padcu se video neuspelega testa naloži kot artefakt `e2e-posnetki`, povezava do njega pa je v komentarju na PR. |
| **megalinter** | [MegaLinter](https://megalinter.io) po [`.mega-linter.yml`](.mega-linter.yml) na spremenjeni kodi: ESLint (JS/JSX – potencialne napake, kompleksnost), JSCPD (podvajanje, prag 3 %), Semgrep (varnostna pravila za Node.js/Express/React in lastna pravila za bližnjice agentov v [`.semgrep/`](.semgrep/)) in Trivy (ranljive odvisnosti). Rezultat je komentar na PR in artefakt `megalinter-reports`. |
| **agent-scan** | Ločen workflow [`agent-scan.yml`](.github/workflows/agent-scan.yml) samo ob spremembi `SKILL.md`, `.claude/skills/`, `.mcp.json` ali `.github/mcp.json`: [NVIDIA SkillSpector](https://github.com/NVIDIA/SkillSpector) statično pregleda skille in konfiguracijo MCP brez zagona MCP strežnikov, skripta pa preveri še zapisane skrivnosti. Tveganje HIGH/CRITICAL ali nepopoln pregled podre job; rezultat je komentar na PR. Ne potrebuje žetona ([ADR 0010](docs/adr/0010-skillspector-za-pregled-konfiguracije-agenta.md)). |
| **deploy** | Samo ob pushu na `main` in ko `lint`, `build`, `test`, `e2e` in `megalinter` uspejo. V okolju `production` prenese artefakta iz joba build, ju brez ponovne gradnje zapakira v Docker sliki (`deploy/`), ju objavi na GitHub Container Registry in prek deploy hookov namesti na Render. Na koncu preveri, ali sta frontend in `/api/health` dostopna. |

Namestitev: frontend in backend sta ločeni storitvi Render (Docker slike), podatkovna baza je MongoDB Atlas. Navodila za nastavitev so v [docs/NAMESTITEV-RENDER.md](docs/NAMESTITEV-RENDER.md), lokalni zagon pa v [docs/LOKALNI_ZAGON.md](docs/LOKALNI_ZAGON.md).

## Dokumentacija

- [Zasnova rešitve](docs/01-zasnova-resitve.md)
- [Funkcionalnosti in obseg](docs/02-funkcionalnosti-in-obseg.md)
- [Podatkovni model](docs/03-podatkovni-model.md)
- [Arhitektura in tehnološki sklad](docs/04-arhitektura-in-tehnoloski-sklad.md)
- [Uporabniške zgodbe](docs/05-uporabniske-zgodbe.md)
- [Wireframes](docs/06-wireframes.md)
- [Pregled prevzetega projekta](docs/07-pregled-projekta.md)
- [Arhitekturne odločitve (ADR)](docs/adr/)
- [Specifikacije funkcionalnosti](docs/specs/)
- [Lokalni zagon](docs/LOKALNI_ZAGON.md)
- [Namestitev na Render](docs/NAMESTITEV-RENDER.md)

## Agentno programiranje

Projekt je pripravljen za delo s kodirnim agentom **[Claude Code](https://docs.claude.com/en/docs/claude-code/overview)** (Anthropic). Agent v repozitoriju najde navodila, kontekst, ponovljive postopke, povratne informacije (lint, testi) in dostop do zunanjih sistemov (MCP).

### Zagon

```bash
npm install -g @anthropic-ai/claude-code   # enkratna namestitev (Node.js 18+)
npm ci --prefix backend && npm ci --prefix frontend
export GITHUB_PERSONAL_ACCESS_TOKEN=...    # za MCP strežnik github (fine-grained PAT, samo ta repozitorij)
npx -y playwright@1.66.0-alpha-2026-11-18 install chromium   # brskalnik za MCP strežnik playwright
npm ci --prefix mcp-server                 # lasten MCP strežnik hisniservis
export HISNISERVIS_EMAIL=... HISNISERVIS_GESLO=...   # račun agenta (glej mcp-server/README.md)
claude                                     # v korenu repozitorija
```

Ob prvem zagonu Claude Code vpraša za zaupanje projektu in odobritev MCP strežnikov iz `.mcp.json`. Stanje strežnikov preverite z ukazom `/mcp`, naložena navodila z `/memory`, skills pa se prikažejo v `/skills`. Primer naloge: *»Implementiraj docs/specs/001-zgodovina-popravil po tasks.md.«*

### Datoteke za agenta

| Datoteka | Namen |
|---|---|
| [`AGENTS.md`](AGENTS.md) | Glavna navodila: ukazi (namestitev, zagon, lint, testi), struktura, kdaj brati katero dokumentacijo, konvencije, pravilo »lint + testi pred oddajo«, prepovedana območja in varnostne omejitve. |
| [`CLAUDE.md`](CLAUDE.md) | Samo `@AGENTS.md` – Claude Code tako naloži ista navodila. |
| [`.claude/settings.json`](.claude/settings.json) | Dovoljeni, prepovedani (`rm -rf`, `git push --force`, branje `.env`, ključev …) in potrjevanja potrebni ukazi ter urejanje (`.github/workflows/`, `deploy/`, modeli). Hook `PostToolUse`. |
| [`.claude/hooks/lint-spremenjeno.sh`](.claude/hooks/lint-spremenjeno.sh) | Po vsakem urejanju `.js`/`.jsx` v `frontend/` ali `backend/` zažene `eslint --fix` na tej datoteki; preostale napake vrne agentu. |
| [`.claude/skills/`](.claude/skills/) | Ponovljivi postopki: `nova-api-tocka`, `nova-stran`, `pisanje-testov`, `pisanje-adr` (s skripto `nov-adr.sh`), `preverjanje-skladnosti` (pregled združenega PR proti spec in ADR; primer [`docs/skladnost/PR-8.md`](docs/skladnost/PR-8.md)). |
| [`.mcp.json`](.mcp.json) | MCP strežniki `github` (issues, PR, stanje CI; žeton iz `GITHUB_PERSONAL_ACCESS_TOKEN`), `playwright` (preverjanje UI v brskalniku) in lasten `hisniservis`. |
| [`mcp-server/`](mcp-server/) | Lasten MCP strežnik, prek katerega agent uporablja aplikacijo (6 orodij, 2 vira; račun agenta iz `HISNISERVIS_EMAIL`/`HISNISERVIS_GESLO`). Zagon, orodja in primer: [`mcp-server/README.md`](mcp-server/README.md). |
| [`docs/specs/`](docs/specs/) | Specifikacijski tok `spec.md` → `plan.md` → `tasks.md` za posamezno funkcionalnost (npr. [001 – zgodovina popravil](docs/specs/001-zgodovina-popravil/), [002 – profil izvajalca](docs/specs/002-profil-izvajalca/)). |
| [`docs/`](docs/) | Uporabniške zgodbe, podatkovni model, arhitektura, ADR, wireframes – agent jih bere po tabeli v `AGENTS.md`. |
