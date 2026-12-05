import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import "./PregledPopravil.css";
import "./ProfilIzvajalca.css";

import { API_URL } from "../config";

const oblikujDatum = (vrednost) =>
  vrednost
    ? new Date(vrednost).toLocaleDateString("sl-SI", {
        month: "long",
        year: "numeric",
      })
    : "Ni navedeno";

const zacetnici = (ime = "", priimek = "") =>
  `${ime.charAt(0)}${priimek.charAt(0)}`.toUpperCase();

// Javni profil izvajalca (US-13). Kontakt prikaže samo prijavljenim.
function ProfilIzvajalca({ uporabnik, token }) {
  const { id } = useParams();

  const [izvajalec, setIzvajalec] = useState(null);
  const [nalaganje, setNalaganje] = useState(true);
  const [napaka, setNapaka] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    const nalozi = async () => {
      try {
        const response = await fetch(
          `${API_URL}/api/izvajalci/${id}`,
          {
            headers: token
              ? { Authorization: `Bearer ${token}` }
              : {},
            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message ||
            "Napaka pri pridobivanju profila izvajalca."
          );
        }

        if (!controller.signal.aborted) {
          setIzvajalec(data.izvajalec);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setNapaka(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setNalaganje(false);
        }
      }
    };

    nalozi();

    return () => controller.abort();
  }, [id, token]);

  const prijavljen = Boolean(uporabnik && token);

  return (
    <div className="pp-layout pi-layout">

      {/* ZGORNJA NAVIGACIJA */}
      <header className="pp-header">
        <Link to="/popravila" className="pp-brand">
          <span className="pp-brand-icon">⌂</span>
          <strong>HišniServis</strong>
          <span className="pp-brand-subtitle">
            Profil izvajalca
          </span>
        </Link>

        <div className="pp-header-right">
          {prijavljen ? (
            <span className="pp-vloga">
              {uporabnik.ime} · {uporabnik.vloga}
            </span>
          ) : (
            <Link to="/login" className="pi-povezava">
              Prijava
            </Link>
          )}
        </div>
      </header>

      {/* GLAVNA VSEBINA */}
      <main className="pp-main pi-main">
        <div className="pp-breadcrumb">
          <Link to="/popravila">Popravila</Link>
          <span>›</span>
          Profil izvajalca
        </div>

        {nalaganje && (
          <div className="pi-kartica">Nalaganje profila...</div>
        )}

        {napaka && (
          <div className="pp-alert pp-error" role="alert">
            {napaka}
          </div>
        )}

        {izvajalec && (
          <>
            <section className="pi-kartica pi-glava">
              <div className="pi-avatar" aria-hidden="true">
                {zacetnici(izvajalec.ime, izvajalec.priimek)}
              </div>

              <div>
                <h1>
                  {izvajalec.ime} {izvajalec.priimek}
                </h1>
                <span className="pi-znacka">
                  {izvajalec.specializacija}
                </span>
              </div>
            </section>

            <div className="pi-mreza">
              <section className="pi-kartica">
                <h2>Opis storitev</h2>
                <p className="pi-opis">{izvajalec.opis}</p>
              </section>

              <aside className="pi-stolpec">
                <section className="pi-kartica">
                  <h2>Podatki</h2>
                  <dl className="pi-podatki">
                    <div>
                      <dt>Zaključena popravila</dt>
                      <dd>{izvajalec.stevilo_zakljucenih}</dd>
                    </div>
                    <div>
                      <dt>Član od</dt>
                      <dd>{oblikujDatum(izvajalec.clan_od)}</dd>
                    </div>
                  </dl>
                </section>

                <section className="pi-kartica">
                  <h2>Kontakt</h2>
                  {izvajalec.kontakt ? (
                    <dl className="pi-podatki">
                      <div>
                        <dt>E-pošta</dt>
                        <dd>
                          <a href={`mailto:${izvajalec.kontakt.email}`}>
                            {izvajalec.kontakt.email}
                          </a>
                        </dd>
                      </div>
                      <div>
                        <dt>Telefon</dt>
                        <dd>
                          <a
                            href={`tel:${izvajalec.kontakt.telefon.replace(/\s/g, "")}`}
                          >
                            {izvajalec.kontakt.telefon}
                          </a>
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="pi-skrito">
                      Kontaktni podatki so vidni samo prijavljenim uporabnikom.
                    </p>
                  )}
                </section>
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default ProfilIzvajalca;
