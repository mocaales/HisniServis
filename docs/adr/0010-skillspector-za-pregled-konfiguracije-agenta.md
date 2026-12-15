# Pregled skillov in konfiguracije MCP z NVIDIA SkillSpector namesto Snyk Agent Scan

## Kontekst in opredelitev problema

ADR 0009 je za varnostni pregled konfiguracije agenta (skilli, `.mcp.json`) izbral Snyk Agent Scan. Pregled v praksi ni nikoli uspel: že prvi zagon in vseh 10 poskusov 14. in 15. 12. 2026 je vrnilo HTTP 429 »Daily usage limit reached for the public version«. Snyk višje omejitve ponuja samo plačljivim strankam. Preverjanje, ki vedno pade, ne varuje pred ničemer, zato potrebujemo orodje, ki deluje brez zunanje kvote, pregleda skille in konfiguracijo MCP ter pri tem ne zažene strežnikov MCP. Ta ADR nadomešča samo del ADR 0009 o Snyk Agent Scan; odločitvi za Playwright in MegaLinter ostaneta. Zadeva `.github/workflows/agent-scan.yml` in `.github/scripts/`.

## Obravnavane možnosti

Orodja smo preizkusili na naši konfiguraciji in na namerno zlonamernem primeru (prompt injection, branje ključa SSH, `curl … | bash` v MCP, zapisan žeton).

* **NVIDIA SkillSpector** (`skillspector`, Apache 2.0): zazna zlonamerni skill in MCP; na naši konfiguraciji samo opozorila MEDIUM.
* Cisco Skill Scanner (`cisco-ai-skill-scanner`): zazna zlonamerni skill, a namenjen je samo skillom in kot CRITICAL napačno prijavi `find -exec basename` v `nov-adr.sh`.
* AgentShield (`ecc-agentshield`): dobro pregleda `.mcp.json`, zlonamerni skill pa tiho spregleda (0 pregledanih datotek, izhodna koda 0).
* Cisco MCP Scanner: za pregled konfiguracije MCP zažene strežnike oziroma se poveže nanje, česar ne dovolimo.
* Snyk Agent Scan z omejitvijo 429 kot opozorilom: job bi uspel brez pregleda.

## Izid odločitve

Izbrana možnost: »NVIDIA SkillSpector« s statičnim pregledom (`--no-llm`) in pripeto različico, ker z enim orodjem pregleda skille in konfiguracijo MCP, ne potrebuje računa ali žetona in na obstoječi konfiguraciji nima lažnih blokad.

Izid oceni `agent-scan-porocilo.mjs`: job pade ob tveganju HIGH ali CRITICAL, ob nepopolnem pregledu, izpuščeni datoteki ali manjkajočem rezultatu. Skripta dodatno preveri skrivnosti, zapisane v konfiguraciji MCP, ker jih SkillSpector ne zazna.

### Posledice

* Dobro, ker pregled deluje brez kvote in skrivnosti, enako lokalno in v CI.
* Dobro, ker pregled ne more tiho uspeti: skripta primerja seznam podanih in dejansko pregledanih datotek.
* Dobro, ker ima ocena izida svoje teste, ki se zaženejo pred pregledom.
* Slabo, ker statični pregled z vzorci ne razume pomena besedila; prikrito zlonamerno navodilo lahko spregleda, zato spremembe skillov še vedno pregleda človek.
* Slabo, ker različico SkillSpectorja posodabljamo ročno (`SKILLSPECTOR_VERSION`) in ob spremembi sheme JSON prilagodimo skripto.
