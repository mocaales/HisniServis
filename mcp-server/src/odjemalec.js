// Odjemalec za REST API HišniServis. Prijavi se z računom agenta,
// hrani JWT v pomnilniku in se ob poteku žetona (401) prijavi znova.

export class NapakaApi extends Error {
  constructor(status, message) {
    super(message);
    this.name = "NapakaApi";
    this.status = status;
  }
}

export function preberiNastavitve(okolje = process.env) {
  const apiUrl = (okolje.HISNISERVIS_API_URL || "http://localhost:5000")
    .trim()
    .replace(/\/+$/, "");
  const email = okolje.HISNISERVIS_EMAIL?.trim();
  const geslo = okolje.HISNISERVIS_GESLO;

  const manjkajo = [
    !email && "HISNISERVIS_EMAIL",
    !geslo && "HISNISERVIS_GESLO",
  ].filter(Boolean);

  if (manjkajo.length > 0) {
    throw new Error(
      `Manjkajo okoljske spremenljivke: ${manjkajo.join(", ")}. ` +
        "Nastavi poverilnice računa agenta (glej mcp-server/README.md)."
    );
  }

  try {
    new URL(apiUrl);
  } catch {
    throw new Error(`HISNISERVIS_API_URL ni veljaven URL: ${apiUrl}`);
  }

  return { apiUrl, email, geslo };
}

export class OdjemalecApi {
  constructor({ apiUrl, email, geslo }, fetchFn = globalThis.fetch) {
    this.apiUrl = apiUrl;
    this.email = email;
    this.geslo = geslo;
    this.fetch = fetchFn;
    this.token = null;
  }

  async #zahteva(pot, { metoda = "GET", telo, glave = {} } = {}) {
    let odgovor;

    try {
      odgovor = await this.fetch(`${this.apiUrl}${pot}`, {
        method: metoda,
        headers: glave,
        body: telo,
      });
    } catch (error) {
      throw new NapakaApi(
        0,
        `Backend na ${this.apiUrl} ni dosegljiv (${error.message}).`
      );
    }

    const podatki = await odgovor.json().catch(() => ({}));

    if (!odgovor.ok) {
      throw new NapakaApi(
        odgovor.status,
        podatki.message || `Zahteva ${metoda} ${pot} ni uspela.`
      );
    }

    return podatki;
  }

  async prijava() {
    const podatki = await this.#zahteva("/api/auth/login", {
      metoda: "POST",
      glave: { "Content-Type": "application/json" },
      telo: JSON.stringify({ email: this.email, geslo: this.geslo }),
    });

    this.token = podatki.token;
    return podatki.uporabnik;
  }

  // Zahteva z JWT agenta; ob 401 se enkrat ponovno prijavi.
  async #zPrijavo(pot, moznosti = {}) {
    if (!this.token) await this.prijava();

    const klic = () =>
      this.#zahteva(pot, {
        ...moznosti,
        glave: {
          ...moznosti.glave,
          Authorization: `Bearer ${this.token}`,
        },
      });

    try {
      return await klic();
    } catch (error) {
      if (error instanceof NapakaApi && error.status === 401) {
        await this.prijava();
        return klic();
      }
      throw error;
    }
  }

  jaz() {
    return this.#zPrijavo("/api/auth/me");
  }

  odprtaPopravila() {
    return this.#zahteva("/api/popravila");
  }

  popravilo(id) {
    return this.#zPrijavo(`/api/popravila/${encodeURIComponent(id)}`);
  }

  mojaPopravila() {
    return this.#zPrijavo("/api/popravila/moja");
  }

  profilIzvajalca(id) {
    return this.#zPrijavo(`/api/izvajalci/${encodeURIComponent(id)}`);
  }

  oddajPonudbo(ponudba) {
    return this.#zPrijavo("/api/ponudbe", {
      metoda: "POST",
      glave: { "Content-Type": "application/json" },
      telo: JSON.stringify(ponudba),
    });
  }

  objaviPopravilo({ naslov, kategorija, opis, lokacija }) {
    // Backend sprejema multipart/form-data (zaradi neobvezne fotografije).
    const obrazec = new FormData();
    obrazec.append("naslov", naslov);
    obrazec.append("kategorija", kategorija);
    obrazec.append("opis", opis);
    if (lokacija) obrazec.append("lokacija", lokacija);

    return this.#zPrijavo("/api/popravila", {
      metoda: "POST",
      telo: obrazec,
    });
  }
}
