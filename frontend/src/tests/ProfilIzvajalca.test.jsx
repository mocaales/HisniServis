import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import ProfilIzvajalca from "../pages/ProfilIzvajalca";
import { zamenjajFetch } from "./pomocniki";

const izvajalec = {
  id: "i1",
  ime: "Marko",
  priimek: "Novak",
  specializacija: "Vodovod",
  opis: "Popravila pip, bojlerjev in odtokov.",
  clan_od: "2026-03-15T10:00:00.000Z",
  stevilo_zakljucenih: 4,
  kontakt: null
};

const prikazi = ({ uporabnik = null, token = null } = {}) =>
  render(
    <MemoryRouter initialEntries={["/izvajalci/i1"]}>
      <Routes>
        <Route
          path="/izvajalci/:id"
          element={<ProfilIzvajalca uporabnik={uporabnik} token={token} />}
        />
      </Routes>
    </MemoryRouter>
  );

describe("Profil izvajalca (US-13)", () => {
  it("gostu prikaže ime, specializacijo, opis in število del brez prijave (SK-1)", async () => {
    const fetch = zamenjajFetch([200, { izvajalec }]);
    prikazi();

    expect(
      await screen.findByRole("heading", { name: "Marko Novak" })
    ).toBeInTheDocument();
    expect(screen.getByText("Vodovod")).toBeInTheDocument();
    expect(screen.getByText("Popravila pip, bojlerjev in odtokov.")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(
      "http://localhost:5000/api/izvajalci/i1",
      expect.objectContaining({ headers: {} })
    );
  });

  it("gostu skrije kontakt in ponudi prijavo (SK-3)", async () => {
    zamenjajFetch([200, { izvajalec }]);
    prikazi();

    expect(
      await screen.findByText("Kontaktni podatki so vidni samo prijavljenim uporabnikom.")
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Prijava" })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("link", { name: /@/ })).not.toBeInTheDocument();
  });

  it("prijavljenemu stanovalcu prikaže e-pošto in telefon (SK-2)", async () => {
    const fetch = zamenjajFetch([
      200,
      { izvajalec: { ...izvajalec, kontakt: { email: "marko@primer.si", telefon: "041 222 333" } } }
    ]);
    prikazi({ uporabnik: { ime: "Ana", vloga: "Stanovalec" }, token: "t" });

    expect(
      await screen.findByRole("link", { name: "marko@primer.si" })
    ).toHaveAttribute("href", "mailto:marko@primer.si");
    expect(screen.getByRole("link", { name: "041 222 333" })).toHaveAttribute(
      "href",
      "tel:041222333"
    );
    expect(fetch).toHaveBeenCalledWith(
      "http://localhost:5000/api/izvajalci/i1",
      expect.objectContaining({ headers: { Authorization: "Bearer t" } })
    );
  });

  it("prikaže sporočilo, če izvajalec ne obstaja (SK-6)", async () => {
    zamenjajFetch([404, { message: "Izvajalec ne obstaja." }]);
    prikazi();

    expect(await screen.findByRole("alert")).toHaveTextContent("Izvajalec ne obstaja.");
  });
});
