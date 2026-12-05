# Načrt 002: Profil izvajalca

Specifikacija: [spec.md](spec.md). Načrt je pripravil agent (Claude Code), pregleda in potrdi ga razvijalec.

## Pregled rešitve

Nov router `backend/routes/izvajalci.js` z javno končno točko `GET /api/izvajalci/:id`. Prijava je neobvezna: veljaven žeton doda kontaktne podatke, brez žetona (ali z neveljavnim) je odgovor gostovski. Frontend doda javno stran `ProfilIzvajalca` na poti `/izvajalci/:id` in povezavo z imena izvajalca na strani »Prejete ponudbe«. Podatkovni model ostane nespremenjen.

## Backend

**Nova datoteka:** `backend/routes/izvajalci.js`, priklop v `backend/app.js`: `app.use("/api/izvajalci", izvajalciRoutes)`.

```
GET /api/izvajalci/:id            (javno, prijava neobvezna)
  !isValidObjectId(id)                       → 400 "Neveljaven ID izvajalca."
  Uporabnik.findOne({ _id: id, vloga: "Izvajalec", aktiven: true })
    .select("ime priimek specializacija opis email telefon createdAt").lean()
  ni najden                                  → 404 "Izvajalec ne obstaja."
  prijavljen = await jePrijavljen(req)       (jwt.verify + obstoj uporabnika; napaka → false)
  idsSprejetih = Ponudba.distinct("popravilo", { izvajalec: id, status: "SPREJETA" })
  steviloZakljucenih = Popravilo.countDocuments({ _id: { $in: idsSprejetih }, status: "ZAKLJUCENO" })
  200 { message, izvajalec: { id, ime, priimek, specializacija, opis, clan_od,
                              stevilo_zakljucenih, kontakt: { email, telefon } | null } }
  napaka                                     → 500 "Napaka pri pridobivanju profila izvajalca."
```

- `jePrijavljen(req)` je lokalna pomožna funkcija v routerju (ne nov middleware): prebere `Authorization: Bearer …`, preveri žeton z `JWT_SECRET` (`HS256`) in obstoj uporabnika. Napake ne vrže – neveljaven žeton pomeni gosta (nefunkcionalna zahteva).
- Polja se v odgovor prepišejo eksplicitno (bela lista), zato `geslo`, `vloga`, `aktiven` ne morejo uiti (Z-4).
- `kontakt: null` za gosta – frontend tako loči »skrito« od »manjka«.

**Testi:** `backend/tests/izvajalci.test.js` (skill `pisanje-testov`): SK-1, SK-2, SK-3 (tudi neveljaven žeton → gost), SK-4, SK-5 (stanovalec 404, neobstoječ ID 404, neveljaven ID 400, neaktiven izvajalec 404).

## Frontend

**Nove datoteke:**

- `frontend/src/pages/ProfilIzvajalca.jsx` – stran s postavitvijo `pp-layout` / `pp-header` / `pp-main` (brez stranskega menija za gosta; za prijavljene povezava nazaj na `/popravila`). Prikaže kartico profila (začetnici, ime, specializacija), opis storitev, »Član od«, število zaključenih popravil in razdelek *Kontakt*: za prijavljene e-pošta (`mailto:`) in telefon (`tel:`), za gosta besedilo »Kontaktni podatki so vidni samo prijavljenim uporabnikom.« s povezavo na prijavo.
- `frontend/src/pages/ProfilIzvajalca.css` – razredi s predpono `pi-`.
- `frontend/src/tests/ProfilIzvajalca.test.jsx` – SK-1, SK-2/SK-3 (kontakt prijavljen/gost), SK-6.

**Spremembe:**

- `frontend/src/App.jsx` – javna pot `<Route path="/izvajalci/:id" element={<ProfilIzvajalca uporabnik token />} />` (brez zaščite).
- `frontend/src/pages/PrejetePonudbe.jsx` – ime izvajalca postane `<Link to={`/izvajalci/${id}`}>`; obstoječi odgovor `/api/ponudbe/prejete` že vsebuje `izvajalec.id`.
- Test SK-7: nova datoteka `frontend/src/tests/PrejetePonudbe.test.jsx` (povezava na profil).
- Fetch: glava `Authorization` samo, če `token` obstaja.

## Tveganja in odločitve

- **Kontakt brez privolitve v modelu** – rešeno z pravilom »samo prijavljeni« (spec, Odločitve); nastavitev zasebnosti ostane za kasneje, ker zahteva migracijo.
- **Razkrivanje vlog prek 404:** za ne-izvajalce vrnemo enak `404` kot za neobstoječ ID, zato API ne razkrije, ali ID pripada stanovalcu.
- **Brez novega ADR:** ni nove tehnologije; `jsonwebtoken` se že uporablja v `preveriJWT`.
- **Brez sprememb CI**: novi testi se samodejno vključijo v `npm run test:coverage`.

## Pregled načrta

Načrt je pregledal razvijalec (5. 12. 2026) in ga potrdil brez sprememb, vključno z odločitvijo »kontakt samo za prijavljene«.
