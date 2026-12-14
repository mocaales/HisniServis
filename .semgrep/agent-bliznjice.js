// Testni primeri za .semgrep/agent-bliznjice.yml (semgrep --test .semgrep/).
// Datoteka je izločena iz MegaLinterja in ni del aplikacije.
/* global describe, it, test, xit, xdescribe, nalozi, obdelaj */

function prazenCatch() {
  // ruleid: prazen-catch
  try {
    nalozi();
  } catch (napaka) {}

  // ruleid: prazen-catch
  try {
    nalozi();
  } catch {}

  // ok: prazen-catch
  try {
    nalozi();
  } catch (napaka) {
    obdelaj(napaka);
  }
}

// ruleid: preskoceni-ali-izolirani-test
describe.skip("preskočen sklop", () => {});
// ruleid: preskoceni-ali-izolirani-test
it.only("izoliran test", () => {});
// ruleid: preskoceni-ali-izolirani-test
test.skip("preskočen test", () => {});
// ruleid: preskoceni-ali-izolirani-test
test.todo("nedokončan test");
// ruleid: preskoceni-ali-izolirani-test
xit("onemogočen test", () => {});
// ruleid: preskoceni-ali-izolirani-test
xdescribe("onemogočen sklop", () => {});
// ok: preskoceni-ali-izolirani-test
it("običajen test", () => {});
// ok: preskoceni-ali-izolirani-test
test.describe("Playwright sklop", () => {});

function nedokoncano() {
  // ruleid: nedokoncana-implementacija
  throw new Error("Not implemented");
}

function nedokoncanoSlo() {
  // ruleid: nedokoncana-implementacija
  throw new Error("Funkcija še ni implementirana");
}

function todoNapaka() {
  // ruleid: nedokoncana-implementacija
  throw new Error("TODO: dokončaj izračun");
}

function pravaNapaka() {
  // ok: nedokoncana-implementacija
  throw new Error("Popravilo ne obstaja.");
}

// ruleid: utisan-linter
// eslint-disable-next-line no-console
console.log(prazenCatch, nedokoncano, nedokoncanoSlo, todoNapaka, pravaNapaka);
