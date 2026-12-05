# Primer seje: Claude Code uporablja MCP strežnik hisniservis

Zapis neinteraktivne seje Claude Code (5. 12. 2026), ki je MCP strežnik naložil iz [`.mcp.json`](../.mcp.json). Backend je tekel lokalno na `http://localhost:5050` s testnimi podatki, račun agenta ima vlogo `Izvajalec`.

```bash
HISNISERVIS_API_URL=http://localhost:5050 HISNISERVIS_EMAIL=agent@primer.si HISNISERVIS_GESLO=*** \
  claude -p "<naloga>" --mcp-config .mcp.json --strict-mcp-config \
  --allowedTools "mcp__hisniservis__*" ReadMcpResourceTool ListMcpResourcesTool --output-format stream-json --verbose
```

- **Model:** `claude-opus-5-5`
- **Stanje MCP strežnikov ob zagonu:** `github` – failed, `playwright` – connected, `hisniservis` – connected

## Naloga

> Prek MCP strežnika hisniservis najprej preveri, s katerim računom in vlogo si prijavljen. Nato poišči odprta vodovodna popravila v Mariboru in za NAJNOVEJŠE med njimi oddaj ponudbo: cena 85,50 EUR, predviden čas 1 dan, opis »Zamenjava kartuše in tesnil, material vključen.«. Na koncu na kratko poročaj v slovenščini, kaj si naredil.

## Klici orodij in virov

### 1. `ReadMcpResourceTool`

Argumenti:

```json
{
  "server": "hisniservis",
  "uri": "hisniservis://racun"
}
```

Rezultat:

```json
{
  "ime": "Agent MCP",
  "email": "agent@primer.si",
  "vloga": "Izvajalec",
  "orodja_za_pisanje": [
    "oddaj_ponudbo"
  ]
}
```

### 2. `mcp__hisniservis__seznam_odprtih_popravil`

Argumenti:

```json
{
  "kategorija": "Vodovod",
  "lokacija": "Maribor",
  "omejitev": 50
}
```

Rezultat:

```json
{
  "skupaj_odprtih": 4,
  "ustreznih": 2,
  "popravila": [
    {
      "id": "6b14055d277538575028eddc",
      "stanovalec": "6b14055d277538575028edda",
      "naslov": "Pušča pipa v kopalnici",
      "kategorija": "Vodovod",
      "opis": "Pipa nad umivalnikom kaplja tudi zaprta.",
      "lokacija": "Maribor",
      "status": "ODPRTO",
      "datum_objave": "2026-12-04T00:00:00.000Z",
      "fotografijaDodana": false
    },
    {
      "id": "6b14055d277538575028eddb",
      "stanovalec": "6b14055d277538575028edda",
      "naslov": "Kaplja kotliček",
      "kategorija": "Vodovod",
      "opis": "WC kotliček stalno teče.",
      "lokacija": "Maribor",
      "status": "ODPRTO",
      "datum_objave": "2026-12-01T00:00:00.000Z",
      "fotografijaDodana": false
    }
  ]
}
```

### 3. `mcp__hisniservis__oddaj_ponudbo`

Argumenti:

```json
{
  "popravilo_id": "6b14055d277538575028eddc",
  "cena": 85.5,
  "predviden_cas": 1,
  "opis": "Zamenjava kartuše in tesnil, material vključen."
}
```

Rezultat:

```json
{
  "message": "Ponudba je bila uspešno oddana.",
  "ponudba": {
    "id": "6b140571277538575028eddf",
    "popravilo": "6b14055d277538575028eddc",
    "izvajalec": "6b14055d277538575028edd9",
    "cena": 85.5,
    "opis": "Zamenjava kartuše in tesnil, material vključen.",
    "predviden_cas": 1,
    "datum_oddaje": "2026-12-05T12:37:05.958Z",
    "status": "ODDANA"
  }
}
```

## Končno poročilo agenta

Ponudba je oddana za najnovejše odprto vodovodno popravilo v Mariboru, »Pušča pipa v kopalnici«.

1. **Račun:** prek vira `hisniservis://racun` sem preveril, da sem prijavljen kot »Agent MCP« (agent@primer.si) z vlogo **Izvajalec**, ki sme oddajati ponudbe.
2. **Iskanje:** med odprtimi popravili sem iskal kategorijo »Vodovod« in lokacijo »Maribor«. Odprti sta dve:
   - »Pušča pipa v kopalnici«, objavljeno 4. 12. 2026 (najnovejše)
   - »Kaplja kotliček«, objavljeno 1. 12. 2026
3. **Ponudba:** za »Pušča pipa v kopalnici« (ID `6b14055d277538575028eddc`) sem oddal ponudbo s ceno 85,50 EUR, predvidenim časom 1 dan in opisom »Zamenjava kartuše in tesnil, material vključen.«. Strežnik je vrnil »Ponudba je bila uspešno oddana.«. Ponudba ima ID `6b140571277538575028eddf` in status **ODDANA**.

V kodi nisem ničesar spremenil.
