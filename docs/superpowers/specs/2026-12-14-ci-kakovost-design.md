# Zasnova: dopolnitev CI/CD (navodilo 1)

## Namen
Cevovod ob PR v `main` poleg lint/build/test preveri E2E tokove, kakovost in varnost kode ter konfiguracijo agenta; rezultati so komentarji na PR. Po združitvi se skladnost s specifikacijami in ADR preveri s skillom (GitHub Agentic Workflows niso na voljo).

## Cilji
- 5 E2E testov (Playwright) glavnih tokov; ob padcu pade job, video gre v artefakt in komentar na PR.
- MegaLinter z `.mega-linter.yml`: ESLint (JS/JSX), JSCPD s pragom, Semgrep (varnost + lastna pravila za bližnjice agentov), Trivy (frontend + backend), samo spremenjena koda; komentar na PR; obvezno preverjanje.
- Snyk Agent Scan ob spremembi konfiguracije agenta (filter `paths`), podane konkretne poti, brez zagona MCP strežnikov, komentar na PR.
- Skill `preverjanje-skladnosti` za pregled združenega PR proti `docs/specs/` in `docs/adr/`, preizkušen na enem PR.

## Ne-cilji
- Spreminjanje `package.json` frontenda/backenda, modelov ali deploy joba.
- Pregled tujega projekta (ročna naloga študenta).

## Omejitve
- Spremembe workflowov, zaščite veje in vklop issues je uporabnik potrdil (2026-12-14).
- `SNYK_TOKEN` doda uporabnik kot GitHub Secret.
- Izbira ponudbe potrebuje transakcije → E2E baza je replica set.

## Pristopi
1. **Izbran:** ločen npm projekt `e2e/` (Playwright) z zaganjalnikom, ki zažene `MongoMemoryReplSet` + backend `app.js` + Vite dev strežnik. Brez Dockerja in skrivnosti, ne posega v `package.json` frontenda/backenda.
2. Playwright v `frontend/` – zavrnjeno: meša unit in E2E odvisnosti, potrebna sprememba frontend paketa.
3. MongoDB kot service container v CI – zavrnjeno: service ne dovoli `--replSet` ukaza brez dodatne inicializacije, lokalno pa bi zahteval Docker.

Za skladnost: GitHub Agentic Workflows (ni dostopa) vs. **skill** (izbran).

## Odločitve
- Workflowi: E2E in MegaLinter kot joba v `ci-cd.yml` (`e2e`, `megalinter`); Snyk kot ločen `agent-scan.yml` s `paths` filtrom (sicer bi bil job obvezen in nikoli zagnan).
- Komentarji na PR: `marocchino/sticky-pull-request-comment` (en posodobljen komentar na preverjanje); MegaLinter z vgrajenim `GITHUB_COMMENT_REPORTER`.
- Lastna Semgrep pravila v `.semgrep/agent-bliznjice.yml`: prazen `catch`, `.skip`/`.only` v testih, `throw new Error("Not implemented")`/`TODO` implementacija.
- Zaščita `main`: obvezni `lint`, `build`, `test`, `e2e`, `megalinter`.
- Nov ADR 0009 za Playwright E2E + MegaLinter.

## Prepuščeno izvajalcu
Konkretni selektorji v testih, prag JSCPD (izhodišče 5 %), izbor linterjev glede na dejanski izhod MegaLinterja.
