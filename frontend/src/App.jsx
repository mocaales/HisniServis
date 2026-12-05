
import { useEffect, useState } from "react";
import {
  Routes,
  Route,
  Navigate,
  useNavigate
} from "react-router-dom";

import Register from "./pages/Register";
import Login from "./pages/Login";
import ObjavaPopravila from "./pages/ObjavaPopravila";
import PregledPopravil from "./pages/PregledPopravil";
import PodrobnostiPopravila from "./pages/PodrobnostiPopravila";
import PrejetePonudbe from "./pages/PrejetePonudbe";
import PotrjenePonudbe from "./pages/PotrjenePonudbe";
import ZgodovinaPopravil from "./pages/ZgodovinaPopravil";
import ProfilIzvajalca from "./pages/ProfilIzvajalca";

import { API_URL } from "./config";

const poti = {
  Stanovalec: "/stanovalec",
  Izvajalec: "/izvajalec",
  Administrator: "/admin"
};

function PreveriPrijavo({
  uporabnik,
  token,
  dovoljenaVloga,
  children
}) {
  if (!uporabnik || !token) {
    return <Navigate to="/login" replace />;
  }

  if (uporabnik.vloga !== dovoljenaVloga) {
    return (
      <Navigate
        to={poti[uporabnik.vloga] || "/login"}
        replace
      />
    );
  }

  return children;
}


function App() {
  const navigate = useNavigate();

  const [prijava, setPrijava] = useState({
    uporabnik: null,
    token: null
  });

  const [preverjanje, setPreverjanje] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    const preveriPrijavo = async () => {
      try {
        const shranjeno = sessionStorage.getItem("prijava");

        if (!shranjeno) return;

        const { token } = JSON.parse(shranjeno);

        if (typeof token !== "string" || !token) {
          throw new Error("JWT manjka.");
        }

        const response = await fetch(`${API_URL}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`
          },
          signal: controller.signal
        });

        if (!response.ok) {
          throw new Error("Prijava ni več veljavna.");
        }

        const data = await response.json();

        if (!poti[data.uporabnik?.vloga]) {
          throw new Error("Neveljavna vloga uporabnika.");
        }

        const novaPrijava = {
          uporabnik: data.uporabnik,
          token
        };

        sessionStorage.setItem(
          "prijava",
          JSON.stringify(novaPrijava)
        );

        if (!controller.signal.aborted) {
          setPrijava(novaPrijava);
        }

      } catch (error) {
        if (controller.signal.aborted) return;

        console.error("Preverjanje prijave:", error.message);
        sessionStorage.removeItem("prijava");

        setPrijava({
          uporabnik: null,
          token: null
        });
      } finally {
        if (!controller.signal.aborted) {
          setPreverjanje(false);
        }
      }
    };

    preveriPrijavo();

    return () => controller.abort();
  }, []);

  const handleLogin = (uporabnik, token) => {
    const novaPrijava = { uporabnik, token };

    sessionStorage.setItem(
      "prijava",
      JSON.stringify(novaPrijava)
    );

    setPrijava(novaPrijava);
  };

  const handleLogout = () => {
    sessionStorage.removeItem("prijava");

    setPrijava({
      uporabnik: null,
      token: null
    });

    navigate("/login", { replace: true });
  };

  if (preverjanje) {
    return (
      <div className="register-page">
        <div className="register-card">
          <h2>Preverjanje prijave...</h2>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/"
        element={
          <Navigate
            to={
              prijava.uporabnik && prijava.token
                ? poti[prijava.uporabnik.vloga] || "/login"
                : "/login"
            }
            replace
          />
        }
      />

      <Route
        path="/register"
        element={<Register />}
      />

      <Route
        path="/login"
        element={<Login onLogin={handleLogin} />}
      />


      {["Stanovalec", "Izvajalec", "Administrator"].map(
        (vloga) => (
          <Route
            key={vloga}
            path={poti[vloga]}
            element={
              <PreveriPrijavo
                uporabnik={prijava.uporabnik}
                token={prijava.token}
                dovoljenaVloga={vloga}
              >
                <Navigate to="/popravila" replace />
              </PreveriPrijavo>
            }
          />
        )
      )}


      <Route
        path="/stanovalec/objavi"
        element={
          <PreveriPrijavo
            uporabnik={prijava.uporabnik}
            token={prijava.token}
            dovoljenaVloga="Stanovalec"
          >
            <ObjavaPopravila token={prijava.token} />
          </PreveriPrijavo>
        }
      />

      <Route
        path="/popravila"
        element={
          <PregledPopravil
            uporabnik={prijava.uporabnik}
            token={prijava.token}
            onLogout={handleLogout}

          />
        }
      />

            
      <Route
        path="/popravila/:id"
        element={
          prijava.uporabnik && prijava.token ? (
            <PodrobnostiPopravila
              uporabnik={prijava.uporabnik}
              token={prijava.token}
            />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      
      <Route
        path="/stanovalec/ponudbe"
        element={
          prijava.uporabnik?.vloga === "Stanovalec" &&
          prijava.token ? (
            <PrejetePonudbe
              uporabnik={prijava.uporabnik}
              token={prijava.token}
            />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      
      <Route
        path="/izvajalec/ponudbe"
        element={
          prijava.uporabnik?.vloga === "Izvajalec" &&
          prijava.token ? (
            <PotrjenePonudbe
              uporabnik={prijava.uporabnik}
              token={prijava.token}
            />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />


            


      <Route
        path="/zgodovina"
        element={
          ["Stanovalec", "Izvajalec"].includes(
            prijava.uporabnik?.vloga
          ) && prijava.token ? (
            <ZgodovinaPopravil
              uporabnik={prijava.uporabnik}
              token={prijava.token}
            />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      {/* Javni profil izvajalca (US-13) – dostopen tudi gostu. */}
      <Route
        path="/izvajalci/:id"
        element={
          <ProfilIzvajalca
            uporabnik={prijava.uporabnik}
            token={prijava.token}
          />
        }
      />

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />
    </Routes>
  );
}

export default App;
