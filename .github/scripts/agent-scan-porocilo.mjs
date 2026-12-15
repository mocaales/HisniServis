// Pretvori JSON izhod NVIDIA SkillSpector v markdown komentar za PR in določi izid.
// Uporaba: node agent-scan-porocilo.mjs <rezultat.json> <koda-skenerja> <mapa-pregleda> [url-zagona]
// Izhod: markdown na stdout; izhodna koda 0 = brez blokirajočih tveganj,
// 1 = tveganje HIGH/CRITICAL ali pregled ni popoln (nikoli tiho ne uspe).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { pathToFileURL } from "node:url";

const BLOKIRAJOCE = new Set(["CRITICAL", "HIGH"]);
const VRSTNI_RED = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];
const OBCUTLJIV_KLJUC = /token|secret|passw|geslo|credential|authorization|api[-_]?key|private[-_]?key/i;
const ZNANI_ZETONI = /\b(gh[pousr]_\w{20,}|github_pat_\w{20,}|sk-[\w-]{20,}|AKIA[0-9A-Z]{16}|xox[abprs]-[\w-]{10,})/;

export function seznamDatotek(mapa) {
  return readdirSync(mapa, { recursive: true, withFileTypes: true })
    .filter((vnos) => !vnos.isDirectory())
    .map((vnos) => relative(mapa, join(vnos.parentPath, vnos.name)).replaceAll("\\", "/"))
    .sort();
}

// Vrednost je varna, če je v celoti referenca na okoljsko spremenljivko (npr. "Bearer ${ZETON}").
// Privzeta vrednost (${GESLO:-skrivnost}) ni varna, ker je zapisana v datoteki.
function jeZapisanaSkrivnost(kljuc, vrednost) {
  if (ZNANI_ZETONI.test(vrednost)) return true;
  if (!OBCUTLJIV_KLJUC.test(kljuc)) return false;
  return vrednost.replace(/^(Bearer|Basic|token)\s+/i, "").replace(/\$\{\w+\}/g, "").trim() !== "";
}

// SkillSpector v konfiguraciji MCP ne zazna zapisanih žetonov, zato jih preverimo sami.
// Vrednosti ne izpišemo, ker je komentar na PR javen.
export function skrivnostiMcp(datoteka, vsebina) {
  const tveganja = [];
  const preglej = (vrednost, pot) => {
    if (vrednost !== null && typeof vrednost === "object") {
      for (const [kljuc, v] of Object.entries(vrednost)) preglej(v, [...pot, kljuc]);
    } else if (typeof vrednost === "string" && jeZapisanaSkrivnost(pot.at(-1) ?? "", vrednost)) {
      tveganja.push({
        resnost: "HIGH",
        pravilo: "MCP-SKRIVNOST",
        opis: "Zapisana skrivnost v konfiguraciji MCP",
        mesto: datoteka,
        dokaz: `${pot.join(".")} = ***`,
        popravek: "Uporabi okoljsko spremenljivko ${IME} in zamenjaj razkriti žeton."
      });
    }
  };
  preglej(JSON.parse(vsebina), []);
  return tveganja;
}

function preveriMcp(mapa, datoteke) {
  const tveganja = [];
  const napake = [];
  for (const datoteka of datoteke.filter((d) => /^\.?mcp\.json$/.test(basename(d)))) {
    try {
      tveganja.push(...skrivnostiMcp(datoteka, readFileSync(join(mapa, datoteka), "utf8")));
    } catch (napaka) {
      napake.push(`\`${datoteka}\` ni veljaven JSON (${napaka.name}).`);
    }
  }
  return { tveganja, napake };
}

function preberiRezultat(pot) {
  try {
    const podatki = existsSync(pot) ? JSON.parse(readFileSync(pot, "utf8")) : null;
    return Array.isArray(podatki?.issues) ? podatki : null;
  } catch (napaka) {
    console.error(`Rezultata ni mogoče prebrati: ${napaka.message}`);
    return null;
  }
}

function napakePregleda(podatki, koda, datoteke) {
  if (datoteke.length === 0) return ["Ni datotek za pregled."];
  if (!podatki) return [`SkillSpector ni vrnil veljavnega rezultata (izhodna koda ${koda}). Glej dnevnik zagona.`];

  const napake = [];
  const pokritost = podatki.analysis_completeness;
  if (!podatki.execution_successful || !pokritost?.is_complete) {
    napake.push(`Pregled ni popoln (stanje: ${pokritost?.status ?? "neznano"}, pokritost: ${pokritost?.coverage_percent ?? "?"} %).`);
  }
  if (koda !== "0") {
    const ocena = podatki.risk_assessment?.score ?? "?";
    napake.push(`SkillSpector se je končal z izhodno kodo ${koda || "neznano"} (skupna ocena tveganja ${ocena}/100).`);
  }
  const pregledane = new Set((podatki.components ?? []).map((k) => k.path));
  const izpuscene = datoteke.filter((d) => !pregledane.has(d));
  if (izpuscene.length > 0) napake.push(`Skener je izpustil datoteke: ${izpuscene.map((d) => `\`${d}\``).join(", ")}.`);
  return napake;
}

function pretvoriZadetek(zadetek) {
  const vrstica = zadetek.location?.start_line;
  return {
    resnost: String(zadetek.severity).toUpperCase(),
    pravilo: zadetek.id,
    opis: [zadetek.category, zadetek.pattern].filter(Boolean).join(" – "),
    mesto: `${zadetek.location?.file ?? "–"}${vrstica ? `:${vrstica}` : ""}`,
    dokaz: zadetek.finding ?? "",
    popravek: zadetek.remediation ?? ""
  };
}

export function oceni({ podatki, koda, mapa }) {
  const datoteke = existsSync(mapa) ? seznamDatotek(mapa) : [];
  const mcp = preveriMcp(mapa, datoteke);
  const tveganja = [...(podatki?.issues ?? []).map(pretvoriZadetek), ...mcp.tveganja].sort(
    (a, b) => VRSTNI_RED.indexOf(a.resnost) - VRSTNI_RED.indexOf(b.resnost)
  );
  // Neznana resnost (sprememba sheme skenerja) blokira, da je ne spregledamo.
  const blokirajoca = tveganja.filter((t) => BLOKIRAJOCE.has(t.resnost) || !VRSTNI_RED.includes(t.resnost));
  const napake = [...napakePregleda(podatki, koda, datoteke), ...mcp.napake];
  return { datoteke, tveganja, blokirajoca, napake, uspeh: blokirajoca.length === 0 && napake.length === 0 };
}

// Besedilo iz PR v celici tabele: brez preloma, navpičnic in kode, ki bi pokvarila izpis.
const celica = (besedilo) => {
  const cisto = String(besedilo).replace(/[`|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
  return cisto ? `\`${cisto}\`` : "–";
};

function naslovIzida(ocena) {
  if (ocena.uspeh) {
    return ocena.tveganja.length === 0
      ? "✅ **Brez najdenih tveganj.**"
      : `✅ **Brez blokirajočih tveganj** (opozoril: ${ocena.tveganja.length}).`;
  }
  if (ocena.blokirajoca.length > 0) return `❌ **Blokirajočih tveganj (HIGH/CRITICAL): ${ocena.blokirajoca.length}**`;
  return "❌ **Pregled ni uspel** – konfiguracija ni potrjena kot varna.";
}

export function porocilo(ocena, { razlicica = "", urlZagona = "" } = {}) {
  const vrstice = [
    "## 🛡️ Varnostni pregled konfiguracije agenta",
    "",
    naslovIzida(ocena),
    "",
    `Orodje: [NVIDIA SkillSpector](https://github.com/NVIDIA/SkillSpector)${razlicica ? ` ${razlicica}` : ""} (statični pregled) in preverjanje skrivnosti v konfiguraciji MCP. Strežniki MCP se **ne zaženejo**.`
  ];
  if (ocena.napake.length > 0) vrstice.push("", "### Napake pregleda", "", ...ocena.napake.map((n) => `- ${n}`));
  if (ocena.tveganja.length > 0) {
    vrstice.push("", "### Najdena tveganja", "", "| Resnost | Pravilo | Opis | Mesto | Dokaz | Popravek |", "|---|---|---|---|---|---|");
    for (const t of ocena.tveganja) {
      vrstice.push(`| ${t.resnost} | ${[t.pravilo, t.opis, t.mesto, t.dokaz, t.popravek].map(celica).join(" | ")} |`);
    }
  }
  vrstice.push("", `<details><summary>Pregledane datoteke (${ocena.datoteke.length})</summary>`, "");
  vrstice.push(...ocena.datoteke.map((d) => `- \`${d}\``), "", "</details>");
  if (urlZagona) vrstice.push("", `[Podrobnosti zagona](${urlZagona})`);
  return vrstice.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [pot = "", koda = "", mapa = "", urlZagona = ""] = process.argv.slice(2);
  const podatki = preberiRezultat(pot);
  const ocena = oceni({ podatki, koda, mapa });
  console.log(porocilo(ocena, { razlicica: podatki?.metadata?.skillspector_version, urlZagona }));
  process.exitCode = ocena.uspeh ? 0 : 1;
}

export function testniPrimer() {
  return 1;
  const neuporabljena = 2;
}
