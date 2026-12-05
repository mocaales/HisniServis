import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import Popravilo from "../models/Popravilo.js";
import Uporabnik from "../models/Uporabnik.js";
import {
  api,
  objaviPopravilo,
  oddajPonudbo,
  ustvariUporabnika
} from "./pomocniki.js";

const profil = (id, token) => {
  const zahteva = api().get(`/api/izvajalci/${id}`);
  return token ? zahteva.set("Authorization", `Bearer ${token}`) : zahteva;
};

describe("Profil izvajalca (US-13)", () => {
  it("gost dobi ime, priimek, specializacijo in opis izvajalca (SK-1)", async () => {
    const izvajalec = await ustvariUporabnika("Izvajalec");

    const odgovor = await profil(izvajalec.id);

    expect(odgovor.status).toBe(200);
    expect(odgovor.body.izvajalec).toMatchObject({
      id: izvajalec.id,
      ime: "Testni",
      priimek: "Uporabnik",
      specializacija: "Vodovod",
      opis: "Izkušen vodovodar",
      stevilo_zakljucenih: 0
    });
    expect(odgovor.body.izvajalec.clan_od).toBeTruthy();
  });

  it("prijavljen stanovalec vidi tudi e-pošto in telefon (SK-2)", async () => {
    const izvajalec = await ustvariUporabnika("Izvajalec");
    const stanovalec = await ustvariUporabnika();

    const odgovor = await profil(izvajalec.id, stanovalec.token);

    expect(odgovor.status).toBe(200);
    expect(odgovor.body.izvajalec.kontakt).toEqual({
      email: izvajalec.email,
      telefon: "041123456"
    });
  });

  it("gost ne vidi kontakta in odgovor ne vsebuje gesla ali vloge (SK-3)", async () => {
    const izvajalec = await ustvariUporabnika("Izvajalec");

    const odgovor = await profil(izvajalec.id);

    expect(odgovor.status).toBe(200);
    expect(odgovor.body.izvajalec.kontakt).toBeNull();
    expect(odgovor.body.izvajalec).not.toHaveProperty("geslo");
    expect(odgovor.body.izvajalec).not.toHaveProperty("vloga");
    expect(odgovor.body.izvajalec).not.toHaveProperty("aktiven");
    expect(JSON.stringify(odgovor.body)).not.toContain(izvajalec.email);
  });

  it("neveljaven žeton se obravnava kot gost (SK-3)", async () => {
    const izvajalec = await ustvariUporabnika("Izvajalec");

    const odgovor = await profil(izvajalec.id, "neveljaven.zeton");

    expect(odgovor.status).toBe(200);
    expect(odgovor.body.izvajalec.kontakt).toBeNull();
  });

  it("šteje samo zaključena popravila s sprejeto ponudbo izvajalca (SK-4)", async () => {
    const izvajalec = await ustvariUporabnika("Izvajalec");
    const stanovalec = await ustvariUporabnika();
    const zakljucenoId = (await objaviPopravilo(stanovalec.token)).body.popravilo.id;
    const odprtoId = (await objaviPopravilo(stanovalec.token)).body.popravilo.id;
    const ponudba = (await oddajPonudbo(izvajalec.token, zakljucenoId)).body.ponudba;
    await oddajPonudbo(izvajalec.token, odprtoId);
    await api()
      .patch(`/api/ponudbe/${ponudba.id}/izberi`)
      .set("Authorization", `Bearer ${stanovalec.token}`)
      .expect(200);
    await Popravilo.updateOne({ _id: zakljucenoId }, { status: "ZAKLJUCENO" });

    const odgovor = await profil(izvajalec.id);

    expect(odgovor.status).toBe(200);
    expect(odgovor.body.izvajalec.stevilo_zakljucenih).toBe(1);
  });

  it("profil stanovalca, neaktivnega ali neobstoječega uporabnika vrne 404 (SK-5)", async () => {
    const stanovalec = await ustvariUporabnika();
    const neaktiven = await ustvariUporabnika("Izvajalec");
    await Uporabnik.updateOne({ _id: neaktiven.id }, { aktiven: false });

    const odgovori = await Promise.all([
      profil(stanovalec.id),
      profil(neaktiven.id),
      profil(new mongoose.Types.ObjectId().toString())
    ]);

    for (const odgovor of odgovori) {
      expect(odgovor.status).toBe(404);
      expect(odgovor.body.message).toBe("Izvajalec ne obstaja.");
    }
  });

  it("neveljaven ID vrne 400 (SK-5)", async () => {
    const odgovor = await profil("ni-id");

    expect(odgovor.status).toBe(400);
    expect(odgovor.body.message).toBe("Neveljaven ID izvajalca.");
  });
});
