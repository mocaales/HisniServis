# Specifikacija 002: Profil izvajalca

- **Uporabniška zgodba:** [US-13](../../05-uporabniske-zgodbe.md#us-13-profil-izvajalca)
- **Vloge:** Gost, Stanovalec (profil lahko odpre tudi Izvajalec ali Administrator)
- **Wireframe:** [WF-02 – Profil izvajalca](../../06-wireframes.md#2-profil-izvajalca)
- **Stanje:** implementirano

## Problem

Stanovalec na strani »Prejete ponudbe« vidi samo ime in priimek izvajalca. Pred izbiro ponudbe ne more preveriti, s čim se izvajalec ukvarja (specializacija, opis storitev) in koliko del je že opravil. Podatki (`specializacija`, `opis`) so ob registraciji izvajalca že shranjeni v modelu `Uporabnik`, a jih noben API ne vrača.

## Uporabniška zgodba

Kot stanovalec želim pregledati profil izvajalca, da lahko pred izbiro ponudbe preverim njegove storitve in specializacijo.

## Funkcionalne zahteve

1. **Z-1** Javni API vrne profil izvajalca po ID-ju: ime, priimek, specializacijo, opis storitev, datum registracije (»član od«) in število zaključenih popravil.
2. **Z-2** Profil je dostopen brez prijave (gost).
3. **Z-3** Kontaktni podatki (e-pošta, telefon) so v profilu prikazani samo **prijavljenim** uporabnikom. Gost jih ne vidi. *(Model nima privolitve za objavo kontakta, zato velja pravilo: kontakt je namenjen samo registriranim uporabnikom platforme. Glej »Odločitve«.)*
4. **Z-4** API nikoli ne vrne gesla, vloge, zastavice `aktiven` ali drugih notranjih polj.
5. **Z-5** Profil obstaja samo za aktivne uporabnike z vlogo `Izvajalec`. Za stanovalca, administratorja, neaktivnega ali neobstoječega uporabnika API vrne `404`, za neveljaven ID pa `400`.
6. **Z-6** Število zaključenih popravil = popravila s statusom `ZAKLJUCENO`, pri katerih ima izvajalec ponudbo s statusom `SPREJETA`.
7. **Z-7** V vmesniku je stran profila na poti `/izvajalci/:id`, dostopna brez prijave. Na strani »Prejete ponudbe« je ime izvajalca povezava na njegov profil.

## Nefunkcionalne zahteve

- Sledi obstoječim konvencijam API-ja (REST, JSON, slovenska sporočila, `_id` → `id`).
- Brez sprememb podatkovnega modela (brez migracij).
- Neveljaven ali potekel žeton pri javnem profilu ne povzroči napake: uporabnik se obravnava kot gost.

## Sprejemni kriteriji

| # | Kriterij (Given / When / Then) | Preverjanje |
|---|---|---|
| SK-1 | *Dano:* registriran izvajalec. *Ko* gost zahteva njegov profil, *potem* dobi ime, priimek, specializacijo in opis. | backend test, frontend test |
| SK-2 | *Dano:* izvajalec. *Ko* profil zahteva prijavljen stanovalec, *potem* vsebuje tudi e-pošto in telefon. | backend test, frontend test |
| SK-3 | Gost v profilu ne vidi e-pošte in telefona; noben odgovor ne vsebuje gesla. | backend test, frontend test |
| SK-4 | *Dano:* izvajalec ima eno zaključeno popravilo s sprejeto ponudbo in eno oddano ponudbo. *Ko* se odpre profil, *potem* je število zaključenih popravil 1. | backend test |
| SK-5 | Profil stanovalca ali neobstoječega uporabnika vrne `404`, neveljaven ID `400`. | backend test |
| SK-6 | Če profil ne obstaja, vmesnik prikaže sporočilo napake. | frontend test |
| SK-7 | Na strani »Prejete ponudbe« ime izvajalca vodi na `/izvajalci/:id`. | frontend test |

## Izven obsega

- Urejanje lastnega profila izvajalca in nastavitev zasebnosti kontakta (zahteva spremembo modela).
- Ocene in povprečna ocena izvajalca (US-14, odvisno od US-09).
- Profilna slika in seznam vseh izvajalcev.

## Odločitve

- **Kontakt samo za prijavljene (Z-3):** kriterij US-13 »kontaktni podatki, ki jih je izvajalec dovolil objaviti« bi zahteval novo polje v modelu `Uporabnik` (migracija). Ob registraciji izvajalec sprejme, da so podatki vidni drugim uporabnikom platforme, zato jih prikažemo prijavljenim in skrijemo gostom. Nastavitev zasebnosti je možna nadgradnja.
