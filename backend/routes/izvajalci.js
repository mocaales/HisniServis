import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import Uporabnik from "../models/Uporabnik.js";
import Ponudba from "../models/Ponudba.js";
import Popravilo from "../models/Popravilo.js";

const router = express.Router();

/*
  Neobvezna prijava: vrne true, če zahteva vsebuje veljaven JWT
  obstoječega uporabnika. Neveljaven ali potekel žeton ne povzroči
  napake – uporabnik se obravnava kot gost (US-13).
*/
const jePrijavljen = async (req) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }

  try {
    const decoded = jwt.verify(
      authHeader.slice(7),
      process.env.JWT_SECRET,
      { algorithms: ["HS256"] }
    );

    if (!mongoose.isValidObjectId(decoded.id)) {
      return false;
    }

    return Boolean(await Uporabnik.exists({ _id: decoded.id }));
  } catch {
    return false;
  }
};

/*
  GET /api/izvajalci/:id

  Javni profil izvajalca (US-13). Kontaktni podatki so vidni
  samo prijavljenim uporabnikom, gost dobi kontakt: null.
*/
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Neveljaven ID izvajalca.",
      });
    }

    const izvajalec = await Uporabnik.findOne({
      _id: id,
      vloga: "Izvajalec",
      aktiven: true,
    })
      .select("ime priimek specializacija opis email telefon createdAt")
      .lean();

    if (!izvajalec) {
      return res.status(404).json({
        message: "Izvajalec ne obstaja.",
      });
    }

    const [prijavljen, idsSprejetih] = await Promise.all([
      jePrijavljen(req),
      Ponudba.distinct("popravilo", {
        izvajalec: id,
        status: "SPREJETA",
      }),
    ]);

    const steviloZakljucenih = await Popravilo.countDocuments({
      _id: { $in: idsSprejetih },
      status: "ZAKLJUCENO",
    });

    return res.status(200).json({
      message: "Profil izvajalca uspešno pridobljen.",
      izvajalec: {
        id: izvajalec._id,
        ime: izvajalec.ime,
        priimek: izvajalec.priimek,
        specializacija: izvajalec.specializacija,
        opis: izvajalec.opis,
        clan_od: izvajalec.createdAt,
        stevilo_zakljucenih: steviloZakljucenih,
        kontakt: prijavljen
          ? {
              email: izvajalec.email,
              telefon: izvajalec.telefon,
            }
          : null,
      },
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Napaka pri pridobivanju profila izvajalca.",
    });
  }
});

export default router;
