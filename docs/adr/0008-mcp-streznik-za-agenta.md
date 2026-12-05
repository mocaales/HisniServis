# MCP strežnik nad obstoječim REST API-jem z uradnim TypeScript SDK in ločenim računom agenta

## Kontekst in opredelitev problema

Kodirni agent (Claude Code) zna pisati kodo za HišniServis, ne more pa uporabljati same aplikacije: pregledati odprtih popravil, prebrati profila izvajalca ali oddati ponudbe. Za to potrebuje MCP (Model Context Protocol) strežnik z orodji in viri. Odločiti je treba, kako strežnik dostopa do podatkov, s katero knjižnico je zgrajen in kako se prijavi, ne da bi bile poverilnice v repozitoriju.

## Obravnavane možnosti

* MCP strežnik v mapi `mcp-server/`, ki kliče obstoječi REST API (ADR 0007), zgrajen z uradnim `@modelcontextprotocol/sdk` (TypeScript SDK, uporabljen iz JavaScripta z ES moduli).
* MCP strežnik z uradnim Python SDK.
* MCP strežnik, ki dostopa neposredno do MongoDB prek Mongoose modelov.
* Prijava strežnika z ločenim uporabniškim računom agenta prek `POST /api/auth/login` ali z novim API ključem v backendu.

## Izid odločitve

Izbrana možnost: »MCP strežnik nad REST API-jem z uradnim TypeScript SDK in ločenim računom agenta«, ker:

- klici gredo skozi isto validacijo, preverjanje JWT, vlog in lastništva kot v spletni aplikaciji, zato agent ne more narediti ničesar, česar ne bi mogel navaden uporabnik z isto vlogo;
- projekt je v celoti v JavaScriptu (Node.js 24, npm – ADR 0002, 0006), zato ni potreben drug jezik ali paketni upravljalnik;
- obstoječa prijava (ADR 0004) zadošča, backend se ne spreminja; račun agenta je navaden račun z vlogo `Izvajalec` ali `Stanovalec`, poverilnice (`HISNISERVIS_EMAIL`, `HISNISERVIS_GESLO`) pa strežnik bere iz okoljskih spremenljivk.

Vhodne argumente orodij validira `zod` (odvisnost SDK-ja), strežnik teče lokalno prek `stdio` in ga Claude Code zažene iz `.mcp.json`. Testi uporabljajo vgrajeni `node:test`, zato ni dodatnih razvojnih odvisnosti.

### Posledice

* Dobro, ker se poslovna pravila ne podvajajo – backend ostane edini vir resnice.
* Dobro, ker ima agent pravice enega uporabnika z eno vlogo; brez gesel in žetonov v repozitoriju.
* Dobro, ker isti strežnik deluje z lokalnim backendom ali nameščenim API-jem na Renderju (`HISNISERVIS_API_URL`).
* Slabo, ker je treba za agenta ustvariti in vzdrževati ločen račun, orodja za pisanje pa so omejena na vlogo tega računa.
* Slabo, ker je `mcp-server/` tretji npm projekt v repozitoriju z lastnimi odvisnostmi in ga obstoječi cevovod CI še ne preverja.
