# Naloge 002: Profil izvajalca

Načrt: [plan.md](plan.md). Naloge se izvajajo po vrsti; po vsaki nalogi agent zažene lint in teste dela, ki ga je spremenil.

## Backend (skill `nova-api-tocka`, `pisanje-testov`)

- [x] **T1** Napiši teste `backend/tests/izvajalci.test.js` za SK-1 do SK-5 (najprej morajo pasti).
- [x] **T2** Ustvari `backend/routes/izvajalci.js` z `GET /:id` in pomožno funkcijo `jePrijavljen`; priklopi router v `backend/app.js`.
- [x] **T3** `npm run lint --prefix backend` in `npm test --prefix backend` – vse zeleno.

## Frontend (skill `nova-stran`, `pisanje-testov`)

- [x] **T4** Napiši teste `frontend/src/tests/ProfilIzvajalca.test.jsx` (SK-1, SK-2, SK-3, SK-6) in `PrejetePonudbe.test.jsx` (SK-7).
- [x] **T5** Ustvari `frontend/src/pages/ProfilIzvajalca.jsx` in `ProfilIzvajalca.css`.
- [x] **T6** Dodaj javno pot `/izvajalci/:id` v `frontend/src/App.jsx`.
- [x] **T7** Ime izvajalca v `PrejetePonudbe.jsx` naj bo povezava na profil.
- [x] **T8** `npm run lint --prefix frontend`, `npm test --prefix frontend`, `npm run build --prefix frontend` – vse zeleno.

## Dokumentacija

- [x] **T9** Posodobi README (API, funkcionalnosti, število testov) in označi spec kot implementiran.
