// Iz JSON poročila Playwrighta sestavi markdown komentar za PR.
// Uporaba: node porocilo.js <rezultati.json> [url-artefakta] [url-zagona]
import { existsSync, readFileSync } from "node:fs";

const [pot = "test-results/rezultati.json", urlArtefakta = "", urlZagona = ""] =
  process.argv.slice(2);

const ikone = { passed: "✅", failed: "❌", timedOut: "⏱️", skipped: "⏭️", interrupted: "⚠️" };

function zberiTeste(suite, pot = []) {
  const ime = suite.title && !suite.title.endsWith(".spec.js") ? [...pot, suite.title] : pot;
  const testi = (suite.specs ?? []).flatMap((spec) =>
    spec.tests.map((test) => {
      const zadnji = test.results.at(-1) ?? {};
      return {
        ime: [...ime, spec.title].join(" › "),
        datoteka: spec.file,
        status: zadnji.status ?? "skipped",
        trajanje: zadnji.duration ?? 0,
        napaka: zadnji.error?.message?.split("\n")[0] ?? "",
        posnetki: (zadnji.attachments ?? []).filter((a) => a.contentType === "video/webm").length
      };
    })
  );
  return [...testi, ...(suite.suites ?? []).flatMap((s) => zberiTeste(s, ime))];
}

const vrstice = ["<!-- e2e-porocilo -->", "## 🎭 E2E testi (Playwright)", ""];

if (!existsSync(pot)) {
  vrstice.push("❌ Poročilo testov ne obstaja – testi se niso zagnali (napaka pri zagonu okolja).");
  if (urlZagona) vrstice.push("", `Dnevnik: ${urlZagona}`);
  console.log(vrstice.join("\n"));
  process.exit(0);
}

const porocilo = JSON.parse(readFileSync(pot, "utf8"));
const testi = (porocilo.suites ?? []).flatMap((s) => zberiTeste(s));
const padli = testi.filter((t) => t.status !== "passed" && t.status !== "skipped");

vrstice.push(
  padli.length === 0
    ? `✅ **Vsi testi uspešni** (${testi.length}/${testi.length})`
    : `❌ **Padlo: ${padli.length} od ${testi.length}**`,
  "",
  "| Test | Datoteka | Status | Trajanje |",
  "|---|---|---|---|",
  ...testi.map(
    (t) => `| ${t.ime} | \`${t.datoteka}\` | ${ikone[t.status] ?? t.status} ${t.status} | ${(t.trajanje / 1000).toFixed(1)} s |`
  )
);

if (padli.length > 0) {
  vrstice.push("", "### Neuspeli testi", "");
  for (const t of padli) {
    vrstice.push(`- **${t.ime}** – ${t.napaka.replace(/\u001b\[[0-9;]*m/g, "")} (posnetkov: ${t.posnetki})`);
  }
  vrstice.push(
    "",
    urlArtefakta
      ? `🎬 **Videoposnetki neuspelih testov:** [prenesi artefakt \`e2e-posnetki\`](${urlArtefakta})`
      : "🎬 Videoposnetki so v artefaktu `e2e-posnetki` tega zagona."
  );
}

if (urlZagona) vrstice.push("", `[Podrobnosti zagona](${urlZagona})`);

console.log(vrstice.join("\n"));
