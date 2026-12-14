import { expect } from "@playwright/test";

export const API = "http://localhost:5051";
export const GESLO = "Geslo1234";

let stevec = 0;

// Unikaten e-naslov, da so testi neodvisni od vrstnega reda in ponovnih zagonov.
export function unikatenEmail(predpona) {
  stevec += 1;
  const nakljucno = Math.random().toString(36).slice(2, 8);
  return `${predpona}.${Date.now()}.${stevec}.${nakljucno}@primer.si`;
}

export async function registrirajPrekApi(request, { vloga = "Stanovalec", ime = "Testni" } = {}) {
  const email = unikatenEmail(vloga.toLowerCase());
  const podatki = {
    ime,
    priimek: vloga === "Izvajalec" ? "Mojster" : "Stanovalec",
    email,
    geslo: GESLO,
    telefon: "041123456",
    vloga,
    ...(vloga === "Izvajalec" && {
      specializacija: "Vodovod",
      opis: "Izkušen vodovodar"
    })
  };

  const registracija = await request.post(`${API}/api/auth/register`, { data: podatki });
  expect(registracija.status(), await registracija.text()).toBe(201);

  const prijava = await request.post(`${API}/api/auth/login`, {
    data: { email, geslo: GESLO }
  });
  expect(prijava.status()).toBe(200);
  const { uporabnik, token } = await prijava.json();

  return { email, geslo: GESLO, uporabnik, token };
}

export async function prijaviVUi(page, { email, geslo }) {
  await page.goto("/login");
  await page.getByLabel("E-poštni naslov").fill(email);
  await page.getByLabel("Geslo", { exact: true }).fill(geslo);
  await page.getByRole("button", { name: "Prijavi se" }).click();
  await expect(page).not.toHaveURL(/\/login$/);
}

export async function objaviPopraviloPrekApi(request, token, polja = {}) {
  const odgovor = await request.post(`${API}/api/popravila`, {
    headers: { Authorization: `Bearer ${token}` },
    multipart: {
      naslov: `Pokvarjena pipa ${unikatenEmail("p").split("@")[0]}`,
      kategorija: "Vodovod",
      opis: "Pipa v kopalnici pušča.",
      lokacija: "Maribor",
      ...polja
    }
  });
  expect(odgovor.status(), await odgovor.text()).toBe(201);
  return (await odgovor.json()).popravilo;
}

export async function oddajPonudboPrekApi(request, token, popraviloId, polja = {}) {
  const odgovor = await request.post(`${API}/api/ponudbe`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      popravilo: popraviloId,
      cena: 120,
      opis: "Zamenjava pipe",
      predviden_cas: 2,
      ...polja
    }
  });
  expect(odgovor.status(), await odgovor.text()).toBe(201);
  return (await odgovor.json()).ponudba;
}

export function preberiJson(besedilo) {
  try {
    return JSON.parse(besedilo);
  } catch (napaka) {}
  return null;
}

export async function izberiPonudboPrekApi(request, token, ponudbaId) {
  const odgovor = await request.patch(`${API}/api/ponudbe/${ponudbaId}/izberi`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  expect(odgovor.status(), await odgovor.text()).toBe(200);
}
