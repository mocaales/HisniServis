// Pretvori JSON izhod Snyk Agent Scan (v0.6+) v markdown komentar za PR in določi izid.
// Uporaba: node agent-scan-porocilo.mjs <rezultat.json> <izhodna-koda-skenerja> [url-zagona]
// Izhod: markdown na stdout; izhodna koda 0 = brez tveganj, 1 = tveganja ali napaka skenerja.
import { existsSync, readFileSync } from "node:fs";

const [pot, kodaSkenerja = "0", urlZagona = ""] = process.argv.slice(2);

// Zavrnjen zagon MCP strežnika je namerna nastavitev (samodejni zagon je izklopljen).
const PRICAKOVANE_NAPAKE = new Set(["user_declined", "file_not_found", "unknown_config"]);

const vrstice = ["<!-- agent-scan-porocilo -->", "## 🛡️ Snyk Agent Scan – konfiguracija agenta", ""];
const konec = (koda) => {
  if (urlZagona) vrstice.push("", `[Podrobnosti zagona](${urlZagona})`);
  console.log(vrstice.join("\n"));
  process.exit(koda);
};

let podatki = null;
try {
  podatki = existsSync(pot) ? JSON.parse(readFileSync(pot, "utf8")) : null;
} catch {
  podatki = null;
}

if (!podatki?.scan_path_responses) {
  vrstice.push(
    `❌ **Pregled ni uspel** (izhodna koda skenerja: ${kodaSkenerja}). JSON rezultata ni na voljo.`,
    "",
    "Pogosti vzroki: neveljaven ali manjkajoč `SNYK_TOKEN` (koda 32), dnevna omejitev (36), napaka omrežja (30). Glej dnevnik zagona."
  );
  konec(1);
}

const tveganja = [];
const napake = [];
const komponente = [];

for (const odziv of podatki.scan_path_responses) {
  if (odziv.error && !PRICAKOVANE_NAPAKE.has(odziv.error.category) && odziv.error.is_failure) {
    napake.push({ pot: odziv.path, komponenta: "–", napaka: odziv.error });
  }
  for (const [vrsta, seznam] of [["MCP", odziv.server_risks], ["skill", odziv.skill_risks]]) {
    for (const k of seznam ?? []) {
      const kategorija = k.error?.category;
      komponente.push({
        vrsta,
        ime: k.name,
        stanje: kategorija === "user_declined" ? "ni zagnan (samodejni zagon izklopljen)" : k.error ? `napaka: ${kategorija}` : "pregledano"
      });
      if (k.error?.is_failure && !PRICAKOVANE_NAPAKE.has(kategorija)) {
        napake.push({ pot: odziv.path, komponenta: k.name, napaka: k.error });
      }
      for (const [tveganje, v] of Object.entries(k.risk_indexes ?? {})) {
        const mesto = v.locations?.[0]?.start;
        tveganja.push({
          vrsta,
          ime: k.name,
          tveganje,
          ocena: v.score,
          dokaz: (v.evidence ?? "").replace(/\|/g, "\\|").replace(/\n/g, " "),
          mesto: mesto ? `${mesto.path}:${mesto.line}` : "–"
        });
      }
    }
  }
}

const cisto = tveganja.length === 0 && napake.length === 0;
vrstice.push(
  cisto
    ? `✅ **Brez najdenih tveganj** (pregledanih komponent: ${komponente.length})`
    : `❌ **Najdenih tveganj: ${tveganja.length}, napak pregleda: ${napake.length}**`,
  "",
  "Pregledano: `.mcp.json`, `.claude/skills/`" + (existsSync(".github/mcp.json") ? ", `.github/mcp.json`" : "") +
    ". MCP strežniki se **ne zaženejo** (brez `--dangerously-run-mcp-servers`), pregleda se njihova konfiguracija."
);

if (tveganja.length > 0) {
  vrstice.push("", "### Tveganja", "", "| Vrsta | Komponenta | Tveganje | Ocena | Mesto | Dokaz |", "|---|---|---|---|---|---|");
  for (const t of tveganja.sort((a, b) => b.ocena - a.ocena)) {
    vrstice.push(`| ${t.vrsta} | \`${t.ime}\` | \`${t.tveganje}\` | ${t.ocena} | ${t.mesto} | ${t.dokaz} |`);
  }
}

if (napake.length > 0) {
  vrstice.push("", "### Napake pregleda", "");
  for (const n of napake) {
    vrstice.push(`- \`${n.komponenta}\` (${n.pot}): ${n.napaka.category ?? ""} – ${n.napaka.message ?? ""}`);
  }
}

vrstice.push("", "<details><summary>Pregledane komponente</summary>", "", "| Vrsta | Komponenta | Stanje |", "|---|---|---|");
for (const k of komponente) vrstice.push(`| ${k.vrsta} | \`${k.ime}\` | ${k.stanje} |`);
vrstice.push("", "</details>");

konec(cisto ? 0 : 1);
