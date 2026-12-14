# Dopolnitev CI/CD (navodilo 1) – načrt implementacije

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ob PR v `main` se zaženejo E2E testi, MegaLinter in (ob spremembi konfiguracije agenta) Snyk Agent Scan; vsak rezultat je komentar na PR; padec E2E ali MegaLinterja prepreči združitev. Skill preveri skladnost združenega PR s specifikacijami in ADR.

**Architecture:** Nov npm projekt `e2e/` (Playwright) z zaganjalnikom, ki zažene `MongoMemoryReplSet` in `backend/server.js`; frontend teče prek Vite. Joba `e2e` in `megalinter` v `ci-cd.yml`, ločen `agent-scan.yml` s filtrom `paths`. Komentarji prek `marocchino/sticky-pull-request-comment` (E2E, Snyk) in vgrajenega `GITHUB_COMMENT_REPORTER` (MegaLinter).

**Tech Stack:** Playwright Test, mongodb-memory-server, MegaLinter v9 (ESLint, JSCPD, Semgrep, Trivy), Snyk Agent Scan (`uvx snyk-agent-scan`), GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-14-ci-kakovost-design.md`

## Global Constraints

- Node.js 24; slovenski komentarji, imena, sporočila in opisi testov (opis v `describe` navaja US).
- Ne spreminjaj `package.json` frontenda/backenda, `backend/models/`, deploy joba.
- E2E vrata: backend `5051`, frontend `5174` (ne 5000 – AirPlay na macOS).
- Brez `eslint-disable`, `test.skip`/`.only`.
- Vsak commit: Conventional Commits v slovenščini, **brez** Co-Authored-By/Claude atribucije (uporabniško pravilo).
- Akcije pripni na glavno različico (`@vN`), enako kot obstoječi workflow.

## Review Focus

1. Lokalni `backend/.env` ne sme preusmeriti E2E na pravo bazo – zaganjalnik nastavi `DB_MODE=local` in `MONGO_URI_LOCAL` pred zagonom (dotenv ne prepiše obstoječih spremenljivk). Preveri ročno: `/api/health` med E2E vrne `databaseMode: local`, URI je `127.0.0.1:<naključna vrata>`.
2. Testi morajo biti neodvisni od vrstnega reda – vsak test ustvari svoje uporabnike z unikatnim e-naslovom (`Date.now()` + naključno). Preveri z `npx playwright test --repeat-each=2`.
3. Komentar na PR iz forka nima pravic – koraki s komentarjem imajo `if: github.event.pull_request.head.repo.full_name == github.repository`.
4. Brez `SNYK_TOKEN` agent scan ne sme tiho uspeti – job objavi komentar »SNYK_TOKEN ni nastavljen« in pade.
5. Lastna Semgrep pravila ne smejo sprožiti lažnih zadetkov na obstoječi kodi – `semgrep --config .semgrep/ backend frontend/src mcp-server/src` vrne 0 zadetkov.

---

### Task 1: Projekt `e2e/` in zaganjalnik okolja

**Files:**
- Create: `e2e/package.json` (`"type": "module"`, devDeps `@playwright/test`, `mongodb-memory-server`; skripti `test: playwright test`, `lint: node --check zagon-backenda.js`)
- Create: `e2e/zagon-backenda.js`
- Create: `e2e/playwright.config.js`
- Create: `e2e/.gitignore` (`test-results/`, `playwright-report/`, `node_modules/`)
- Create: `e2e/tests/pomocniki.js`

**Interfaces:**
- Produces: `zagon-backenda.js` – zažene `MongoMemoryReplSet.create({ replSet: { count: 1 } })`, nato `spawn("node", ["server.js"], { cwd: "../backend" })` z env `DB_MODE=local`, `MONGO_URI_LOCAL=<uri>`, `JWT_SECRET=e2e-skrivnost`, `PORT=5051`, `CORS_ORIGIN=http://localhost:5174`; ob `SIGTERM`/`SIGINT` ustavi backend in replica set.
- Produces: `playwright.config.js` – `testDir: "tests"`, `workers: 1`, `retries: 0`, `use: { baseURL: "http://localhost:5174", video: "retain-on-failure", trace: "retain-on-failure" }`, reporter `[["list"], ["html", { open: "never" }], ["json", { outputFile: "test-results/rezultati.json" }]]` (+ `["github"]` v CI), `webServer` = [backend: `node zagon-backenda.js`, url `http://localhost:5051/api/health`; frontend: `npm run dev --prefix ../frontend -- --port 5174 --strictPort`, env `VITE_API_URL=http://localhost:5051`], `timeout: 120_000` za webServer.
- Produces (`tests/pomocniki.js`): `unikatenEmail(predpona: string): string`; `registrirajPrekApi(request, { vloga, ime?, specializacija? }): Promise<{ email, geslo, uporabnik, token }>` (POST `/api/auth/register` + `/api/auth/login` na `http://localhost:5051`); `prijaviVUi(page, { email, geslo }): Promise<void>` (izpolni `/login`, počaka na preusmeritev); `objaviPopraviloPrekApi(request, token, podatki): Promise<{ id }>`; `oddajPonudboPrekApi(request, token, popraviloId, podatki): Promise<{ id }>`. Natančna telesa zahtev prevzemi iz `backend/tests/pomocniki.js` in `backend/routes/*.js`.

- [ ] **Step 1:** `npm install --prefix e2e -D @playwright/test mongodb-memory-server` in `npx --prefix e2e playwright install chromium`.
- [ ] **Step 2:** Napiši datoteke zgoraj in smoke test `tests/okolje.spec.js`: `GET /api/health` vrne `database: "Povezana"` in stran `/login` prikaže polje »E-pošta«.
- [ ] **Step 3:** `npm test --prefix e2e` → 1 passed (smoke test na koncu Task 2 izbriši, ker ga nadomestijo pravi testi).
- [ ] **Step 4:** Commit `test: ogrodje E2E testov s Playwright`.

### Task 2: Pet E2E testov glavnih tokov

**Files:** `e2e/tests/01-registracija-prijava.spec.js` … `05-zakljucek-zgodovina.spec.js`

**Interfaces:** Consumes pomočnike iz Task 1. Selektorji: `getByLabel`/`getByRole` po besedilih v `frontend/src/pages/*.jsx`.

Vsak test izvede tok v brskalniku, osveži stran (`page.reload()`) in preveri končno stanje:

1. **Registracija in prijava (US-01):** UI registracija Stanovalca → prijava → URL `/stanovalec`; po `reload` ostane prijavljen (URL `/stanovalec`, viden pozdrav/ime); odjava → `/login`.
2. **Objava popravila (US-02, US-03):** Stanovalec (API) se prijavi v UI → `/stanovalec/objava` izpolni naslov, kategorijo, lokacijo, opis → oddaj → po `reload` je naslov v seznamu svojih popravil s statusom `ODPRTO`.
3. **Oddaja ponudbe (US-03, US-04):** popravilo objavi stanovalec (API); Izvajalec v UI poišče naslov z iskalnikom `pp-iskanje`, odpre podrobnosti, odda ponudbo (cena, čas, opis) → po `reload` podrobnosti prikažejo oddano ponudbo / gumb za oddajo ni več na voljo.
4. **Izbira ponudbe (US-05, US-06):** popravilo + ponudba prek API; Stanovalec na `/stanovalec/ponudbe` sprejme ponudbo → po `reload` ima ponudba status `SPREJETA`, popravilo pa `V_TEKU` v seznamu.
5. **Zaključek in zgodovina (US-08, US-10):** sprejeta ponudba prek API; Izvajalec na `/izvajalec/ponudbe` premakne status naprej do `CAKA_POTRDITEV`; Stanovalec potrdi zaključek → po `reload` je popravilo na `/zgodovina` s statusom `ZAKLJUCENO`.

- [ ] **Step 1:** Napiši test 1, zaženi `npx playwright test tests/01* ` v `e2e/` → PASS. Ponovi za teste 2–5 (en test naenkrat; če tok v UI ne obstaja točno tako, prilagodi korak dejanskemu UI in to zapiši v komentar testa).
- [ ] **Step 2:** `npx playwright test --repeat-each=2` → 10 passed (Review Focus 2).
- [ ] **Step 3:** Commit `test: pet E2E testov glavnih uporabniških tokov`.

### Task 3: Job `e2e` v CI s posnetkom in komentarjem

**Files:** Modify `.github/workflows/ci-cd.yml`

- Job `e2e` (`runs-on: ubuntu-latest`, `permissions: contents: read, pull-requests: write`): checkout, setup-node (cache vključuje `e2e/package-lock.json`), cache `~/.cache/mongodb-binaries` in `~/.cache/ms-playwright`, `npm ci` za frontend, backend, e2e, `npx playwright install --with-deps chromium`, `npm test --prefix e2e` (`id: testi`, `continue-on-error: false`).
- `if: failure()`: `actions/upload-artifact@v7` z imenom `e2e-posnetki`, pot `e2e/test-results/**/*.webm` + `e2e/playwright-report`, `id: artefakt`.
- `if: always() && github.event_name == 'pull_request'` (+ pogoj Review Focus 3): skripta `e2e/porocilo.js` iz `test-results/rezultati.json` sestavi markdown (tabela test | status | trajanje; ob padcu povezava `${{ steps.artefakt.outputs.artifact-url }}` in seznam posnetkov) → `marocchino/sticky-pull-request-comment@v2` s `header: e2e`.
- `deploy.needs` dopolni z `e2e`.

- [ ] **Step 1:** Napiši `e2e/porocilo.js` (`node porocilo.js <rezultati.json> <artifact-url> > komentar.md`); lokalno preveri na `test-results/rezultati.json` → izpiše tabelo s 5 vrsticami.
- [ ] **Step 2:** Uredi workflow; `npx --yes actionlint` (ali `docker run rhysd/actionlint`) brez napak.
- [ ] **Step 3:** Commit `ci: E2E testi s posnetkom in komentarjem na PR`.

### Task 4: MegaLinter s pravili kakovosti in varnosti

**Files:**
- Create: `.mega-linter.yml`
- Create: `.semgrep/agent-bliznjice.yml`, `.semgrep/agent-bliznjice.js` (testni primeri z `// ruleid:` / `// ok:` za `semgrep --test`)
- Create: `.jscpd.json`
- Create: `.megalinter/eslint.config.mjs` (samo če MegaLinter ne more uporabiti projektnih konfiguracij – odloči po prvem zagonu)
- Modify: `.github/workflows/ci-cd.yml` (job `megalinter`)

`.mega-linter.yml` – ključne vrednosti:
```yaml
APPLY_FIXES: none
VALIDATE_ALL_CODEBASE: false
ENABLE_LINTERS: [JAVASCRIPT_ES, JSX_ESLINT, COPYPASTE_JSCPD, REPOSITORY_SEMGREP, REPOSITORY_TRIVY]
FILTER_REGEX_EXCLUDE: '(node_modules/|dist/|coverage/|playwright-report/|test-results/|megalinter-reports/|\.semgrep/agent-bliznjice\.js)'
GITHUB_COMMENT_REPORTER: true
REPOSITORY_SEMGREP_RULESETS: [p/javascript, p/nodejs, p/react, p/secrets, p/owasp-top-ten, .semgrep/agent-bliznjice.yml]
REPOSITORY_SEMGREP_ARGUMENTS: [--baseline-commit, origin/main]
REPOSITORY_TRIVY_ARGUMENTS: [--severity, HIGH,CRITICAL, --skip-dirs, node_modules]
COPYPASTE_JSCPD_CONFIG_FILE: .jscpd.json
```
ESLint pravila za potencialne napake in vzdržljivost (v konfiguraciji, ki jo uporablja MegaLinter): `no-unreachable`, `no-unsafe-finally`, `no-useless-catch`, `no-empty: ["error", { allowEmptyCatch: false }]`, `no-unused-vars`, `complexity: ["error", 20]`, `max-depth: ["error", 4]`, `max-params: ["error", 5]`.

`.semgrep/agent-bliznjice.yml` – pravila (vsa `severity: ERROR`, jezik `javascript`):
- `prazen-catch`: `try { ... } catch ($E) {}` in `catch {}`.
- `preskoceni-ali-izolirani-test`: `$T.skip(...)`, `$T.only(...)`, `$T.todo(...)` za `$T` ∈ `describe|it|test`, plus `xit(...)`, `xdescribe(...)`.
- `nedokoncana-implementacija`: `throw new Error("...not implemented...")` (regex `(?i)not implemented|ni implementirano|todo`).
- `utisan-linter`: generic regex `eslint-disable` v `.js`/`.jsx`.

`.jscpd.json`: `threshold` = izmerjen trenutni delež + 1 % zaokroženo (izhodišče 5); `ignore`: `**/node_modules/**`, `**/dist/**`, `**/coverage/**`, `**/package-lock.json`, `**/playwright-report/**`, `**/test-results/**`, `megalinter-reports/**`; `minTokens: 70`; `reporters: ["console", "markdown"]`.

Job `megalinter`: `permissions: contents: read, pull-requests: write, issues: write, statuses: write`; checkout `fetch-depth: 0`; `oxsecurity/megalinter/flavors/javascript@v9` (ali osnovna slika, če flavor nima Trivy/Semgrep) z `GITHUB_TOKEN`; upload `megalinter-reports` vedno.

- [ ] **Step 1:** Napiši `.semgrep/agent-bliznjice.js` s primeri `// ruleid:` za vsako pravilo in `// ok:` za pravilno kodo (catch z obdelavo, `it(...)`).
- [ ] **Step 2:** `uvx semgrep --test .semgrep/` → FAIL (ni pravil).
- [ ] **Step 3:** Napiši `.semgrep/agent-bliznjice.yml`; `uvx semgrep --test .semgrep/` → vsi testi OK.
- [ ] **Step 4:** Review Focus 5: `uvx semgrep --config .semgrep/agent-bliznjice.yml backend frontend/src mcp-server/src e2e --exclude node_modules` → 0 zadetkov (popravi pravilo, ne kode, če gre za lažni zadetek).
- [ ] **Step 5:** `npx --yes jscpd frontend/src backend mcp-server/src e2e --ignore "**/node_modules/**,**/coverage/**,**/dist/**"` → zapiši delež; nastavi `threshold`.
- [ ] **Step 6:** Napiši `.mega-linter.yml`, ESLint konfiguracijo in job; commit `ci: MegaLinter z analizo kakovosti in varnosti`.
- [ ] **Step 7:** Po pushu (Task 7) preberi izhod MegaLinterja; če ESLint ne najde vtičnikov, uvedi `.megalinter/eslint.config.mjs` z vtičniki, ki jih MegaLinter vsebuje (`JAVASCRIPT_ES_CONFIG_FILE`, `JSX_ESLINT_CONFIG_FILE`) in ponovi do zelenega.

### Task 5: Snyk Agent Scan za konfiguracijo agenta

**Files:** Create `.github/workflows/agent-scan.yml`

- `on: pull_request: branches: [main], paths: ["**/SKILL.md", ".claude/skills/**", ".claude/settings.json", ".mcp.json", ".github/mcp.json", "AGENTS.md", "CLAUDE.md", "mcp-server/src/**"]`.
- `permissions: contents: read, pull-requests: write`.
- Koraki: checkout → `astral-sh/setup-uv@v7` → preveri `SNYK_TOKEN` (če prazen: komentar + `exit 1`, Review Focus 4) → `uvx snyk-agent-scan@<zadnja 0.x, pripeta> --ci --json .mcp.json .claude/skills > rezultat.json` (brez `--dangerously-run-mcp-servers`, zato se stdio strežniki ne zaženejo; komentar v YAML to pojasni) → koraki `if: always()`: pretvorba JSON v markdown (`jq`: komponenta, tveganje, resnost) + celoten izhod v `<details>` → sticky komentar `header: agent-scan` → upload `rezultat.json`.
- Ni obvezno preverjanje (sproži se le ob spremembi teh poti).

- [ ] **Step 1:** Pripni različico: `uvx snyk-agent-scan@latest --version`; `uvx snyk-agent-scan@<v> --help` potrdi zastavici `--ci`, `--json` in več poti.
- [ ] **Step 2:** Napiši workflow; actionlint brez napak; commit `ci: Snyk Agent Scan za skille in MCP`.

### Task 6: Skill za preverjanje skladnosti s specifikacijami in ADR

**Files:**
- Create: `.claude/skills/preverjanje-skladnosti/SKILL.md`
- Create: `docs/skladnost/PR-8.md` (rezultat preizkusa)
- Modify: `AGENTS.md` (seznam skillov)

SKILL.md (frontmatter `name: preverjanje-skladnosti`, `description` z »po združitvi PR v main«, »skladnost«, »ADR«, »specifikacija«). Postopek:
1. Vhod: številka PR. `gh pr view N --json title,body,mergeCommit,files` in `gh pr diff N`.
2. Za vsako spremenjeno datoteko poišči zahteve: `docs/specs/*/spec.md` (sprejemni kriteriji), `docs/05-uporabniske-zgodbe.md` (US-xx iz naslova/telesa/commitov), `docs/adr/0001–0009`, `docs/03-podatkovni-model.md`, konvencije v `AGENTS.md`.
3. Preveri: pokritost sprejemnih kriterijev s testi, upoštevanje ADR (sklad, avtentikacija, REST oblika, odzivne kode), konvencije API (koda, `message`, `id`, brez `geslo`).
4. Izhod – povzetek (≤ 5 vrstic) + tabela `| # | Mesto v kodi (datoteka:vrstica) | Zahteva / ADR | Odstopanje | Predlagani popravek | Status |`, Status ∈ `NESKLADJE`, `NEJASNO – manjka/nejasna dokumentacija`.
5. Za vsako `NESKLADJE` predlagaj `gh issue create --title "Skladnost: …" --label skladnost --body …` (z izhodom tabele); ustvari ga po potrditvi uporabnika.
6. Brez sprememb kode – samo poročilo.

- [ ] **Step 1:** Napiši SKILL.md.
- [ ] **Step 2:** Preizkus: izvedi skill na PR #8 (MCP strežnik, ADR 0008) in shrani poročilo v `docs/skladnost/PR-8.md`.
- [ ] **Step 3:** Ustvari issue za najdena `NESKLADJE` (po vklopu issues v Task 7) in povezave dodaj v poročilo.
- [ ] **Step 4:** Commit `docs: skill za preverjanje skladnosti in preizkus na PR #8`.

### Task 7: Dokumentacija, nastavitve repozitorija in PR z dokazi

**Files:** Create `docs/adr/0009-e2e-in-analiza-kode-v-ci.md` (skill `pisanje-adr`); Modify `AGENTS.md` (ukazi za `e2e/`, naučene lekcije), `docs/LOKALNI_ZAGON.md` (razdelek E2E), `README.md` (tehnologije).

- [ ] **Step 1:** Dokumentacija + ADR; commit `docs: E2E, MegaLinter in pregled agenta`.
- [ ] **Step 2:** Lokalno: `npm run lint --prefix backend && npm test --prefix backend`, `npm run lint --prefix frontend && npm test --prefix frontend && npm run build --prefix frontend`, `npm test --prefix e2e` → vse zeleno.
- [ ] **Step 3:** `gh repo edit --enable-issues`; ustvari oznako `skladnost`.
- [ ] **Step 4:** Push veje, `gh pr create` (opis po predlogi). Počakaj na cevovod; popravljaj, dokler `lint`, `build`, `test`, `e2e`, `megalinter` niso zeleni in so na PR komentarji E2E, MegaLinter in Snyk (PR spreminja `.claude/skills` in `AGENTS.md`, zato se Snyk sproži).
- [ ] **Step 5:** Dokaz padca E2E: commit, ki namerno pokvari en assert (`test: začasno pokvarjen E2E za prikaz`), počakaj na rdeč `e2e`, komentar s povezavo do posnetka in artefakt; nato `git revert` tega commita in počakaj na zeleno.
- [ ] **Step 6:** Zaščita `main`: `gh api -X PUT repos/mocaales/HisniServis/branches/main/protection` z `required_status_checks.contexts = ["lint","build","test","e2e","megalinter"]` (ostalo nespremenjeno).
- [ ] **Step 7:** Uporabniku sporoči: dodaj `SNYK_TOKEN` (če še ni) in ponovno zaženi `agent-scan`; ročna naloga »Pregled prvotnega projekta« ostane njemu.
