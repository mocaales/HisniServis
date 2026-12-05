import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import PrejetePonudbe from "../pages/PrejetePonudbe";
import { zamenjajFetch } from "./pomocniki";

const ponudba = {
  id: "p1",
  popravilo: {
    id: "r1",
    naslov: "Pokvarjena pipa",
    kategorija: "Vodovod",
    lokacija: "Maribor",
    status: "ODPRTO"
  },
  izvajalec: { id: "i1", ime: "Marko", priimek: "Novak" },
  cena: 120,
  opis: "Zamenjava pipe",
  predviden_cas: 2,
  datum_oddaje: "2026-11-20T10:00:00.000Z",
  status: "ODDANA"
};

describe("Profil izvajalca (US-13) – povezava s prejetih ponudb", () => {
  it("ime izvajalca vodi na njegov profil (SK-7)", async () => {
    zamenjajFetch([200, { stevilo: 1, ponudbe: [ponudba] }]);
    render(
      <MemoryRouter>
        <PrejetePonudbe uporabnik={{ ime: "Ana", vloga: "Stanovalec" }} token="t" />
      </MemoryRouter>
    );

    expect(
      await screen.findByRole("link", { name: "Marko Novak" })
    ).toHaveAttribute("href", "/izvajalci/i1");
  });
});
