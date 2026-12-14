# E2E testi s Playwright, analiza kode z MegaLinterjem in Snyk Agent Scan v cevovodu CI

## Kontekst in opredelitev problema

Cevovod (`lint`, `build`, `test`) preverja posamezne enote, ne pa celotnih uporabniških tokov v brskalniku, varnosti kode in odvisnosti ali konfiguracije agenta. Pri razvoju z agenti so pogoste bližnjice (prazen `catch`, `it.skip`/`.only`, nedokončane implementacije, utišan linter), ki jih obstoječi ESLint ne zazna vseh. Rezultati preverjanj morajo biti vidni kot komentarji na PR, padec E2E ali analize pa mora preprečiti združitev v `main`. Odločitev zadeva `.github/workflows/`, nov npm projekt `e2e/` in konfiguracijske datoteke v korenu repozitorija. Dopolnjuje ADR 0008 (`mcp-server/` je od PR #9 vključen v CI).

## Obravnavane možnosti

* E2E: **Playwright Test** v ločenem npm projektu `e2e/`, ki sam zažene MongoDB v pomnilniku (replica set), backend in Vite.
* E2E: Playwright v projektu `frontend/` z MongoDB kot service container v GitHub Actions.
* E2E: Cypress.
* Analiza kode: **MegaLinter** (ESLint, JSCPD, Semgrep, Trivy v enem koraku s komentarjem na PR).
* Analiza kode: ločene akcije (CodeQL, `semgrep/semgrep-action`, `aquasecurity/trivy-action`, `jscpd`).
* Pregled agenta: **Snyk Agent Scan** (`uvx snyk-agent-scan`) ob spremembi skillov ali `.mcp.json`.

## Izid odločitve

Izbrana možnost: »Playwright v `e2e/` + MegaLinter (javascript flavor) + Snyk Agent Scan«, ker:

- ločen projekt `e2e/` ne spreminja odvisnosti frontenda in backenda; testi ne potrebujejo Dockerja ali skrivnosti (enak pristop kot backend testi, `mongodb-memory-server`), zato tečejo enako lokalno in v CI; Playwright privzeto snema video neuspelih testov (`video: retain-on-failure`);
- service container ne more brez dodatnega koraka zagnati replica seta, ki ga zahteva transakcija pri izbiri ponudbe;
- MegaLinter združi vsa zahtevana preverjanja (`ENABLE_LINTERS`) v eni konfiguraciji (`.mega-linter.yml`), analizira samo spremenjene datoteke (`VALIDATE_ALL_CODEBASE: false`, Semgrep `--baseline-commit`) in sam objavi komentar na PR;
- lastna Semgrep pravila (`.semgrep/agent-bliznjice.yml`) imajo teste (`semgrep --test`) in ciljajo bližnjice agentov;
- Snyk Agent Scan pregleda skille in MCP konfiguracijo, ne da bi zagnal MCP strežnike (brez `--dangerously-run-mcp-servers`).

### Posledice

* Dobro, ker so glavni tokovi (US-01–US-06, US-08, US-10) pokriti od brskalnika do baze, neuspeli test pa ima video kot artefakt in povezavo v komentarju na PR.
* Dobro, ker bližnjice agentov, varnostne napake in ranljive odvisnosti ustavijo PR pred združitvijo (obvezni preverbi `e2e` in `megalinter`).
* Slabo, ker je `e2e/` četrti npm projekt in cevovod traja dlje (prenos slike MegaLinter, Chromium).
* Slabo, ker ESLint v MegaLinterju uporablja samostojno konfiguracijo brez vtičnikov (`.megalinter/eslint.config.mjs`), saj MegaLinter ne razreši uvozov iz projektnih `node_modules`; pravila React ostanejo v jobu `lint`.
* Slabo, ker Snyk Agent Scan potrebuje `SNYK_TOKEN` (brezplačni račun z dnevno omejitvijo) in zunanjo storitev; brez žetona pregled pade z jasnim sporočilom.
