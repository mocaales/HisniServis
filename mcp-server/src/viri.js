// Statični kontekst za agenta: podatkovni model in poslovna pravila,
// povzeta po backend/models/*.js in backend/routes/*.js.

export const PODATKOVNI_MODEL = `# HišniServis – podatkovni model in pravila

## Vloge
- **Stanovalec** objavlja popravila, primerja prejete ponudbe in izbere eno.
- **Izvajalec** pregleduje odprta popravila in oddaja ponudbe; ob registraciji navede specializacijo in opis.
- **Administrator** ni mogoče registrirati prek API-ja.

## Entitete (MongoDB, ID je 24-mestni šestnajstiški niz)

### Uporabnik
ime, priimek, email (unikaten), geslo (nikoli v odgovorih), telefon, vloga,
specializacija in opis (samo Izvajalec), aktiven, createdAt.

### Popravilo
stanovalec (ID), naslov, kategorija, opis, lokacija (neobvezno),
fotografija (binarno; API vrne samo fotografijaDodana), status, datum_objave.

### Ponudba
popravilo (ID), izvajalec (ID), cena (EUR, > 0, največ 2 decimalki),
opis, predviden_cas (celo število dni, ≥ 1), datum_oddaje, status.
Izvajalec lahko za isto popravilo odda največ eno ponudbo (sicer 409).

## Statusi popravila
| Status | Pomen | Kdo ga nastavi |
|---|---|---|
| ODPRTO | objavljeno, sprejema ponudbe | ob objavi |
| V_TEKU | ponudba izbrana | stanovalec z izbiro ponudbe |
| V_DELU | izvajalec je začel delo | izbrani izvajalec |
| CAKA_POTRDITEV | izvajalec je delo končal | izbrani izvajalec |
| ZAKLJUCENO | stanovalec je potrdil zaključek | stanovalec |

Prehodi so samo naprej v tem vrstnem redu; drugačen prehod vrne 409.

## Statusi ponudbe
ODDANA → SPREJETA (izbrana) ali ZAVRNJENA (ob izbiri druge ponudbe za isto popravilo).

## Pravila za agenta
- Ponudbo je mogoče oddati samo za popravilo s statusom ODPRTO in samo z računom vloge Izvajalec.
- Popravilo lahko objavi samo račun vloge Stanovalec.
- Vlogo računa agenta pove vir hisniservis://racun.
- Kontaktni podatki izvajalca so vidni samo prijavljenim uporabnikom (US-13).
`;
