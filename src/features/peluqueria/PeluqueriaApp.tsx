import { useEffect, useState } from "react";
import { DemoReservationsPage } from "./DemoReservationsPage";
import { PeluqueriaAdminPage } from "./PeluqueriaAdminPage";
import { PeluqueriaHomePage } from "./PeluqueriaHomePage";
import { PeluqueriaLoginPage } from "./PeluqueriaLoginPage";
import { SalonHeader } from "./components/SalonHeader";
import { applySalonTheme, toSalonTheme, type SalonTheme } from "./peluqueria.theme";
import { fetchSalon, logoutOwner, PeluqueriaSalonNotFoundError } from "./peluqueria.client";
import { clearOwnerSession, loadOwnerSession, saveOwnerSession, type OwnerSession } from "./peluqueria.session";
import type { PeluqueriaSalon } from "./peluqueria.types";

// Ruteo por hash (GitHub Pages no sirve rutas de verdad):
//   #/<local>          -> la clienta reserva su turno en ese local
//   /<local>/          -> lo mismo, con el logo del local en la vista previa (10/12/2026)
//   #/<local>/admin    -> panel del dueño de ese local (con login)
//   (sin hash) o #admin -> entrada del DUEÑO: login, y si ya tiene sesion
//                           pasa directo al panel de su local (25/11/2026)
// La demo para mostrar a prospectos vive ahora en #/demo.
//   #/demo/ver          -> solo la demo: ver las reservas sin login
type Route = { slug: string | null; admin: boolean; view: boolean };

// El unico local con "Ir a administrador" sin login (para mostrar la app).
const DEMO_SLUG = "demo";

const LOGIN_HEADER = { name: "Reservas", logoUrl: null };

// Pagina propia de un local ("<base>/katy/", ver salonPages.json): sin hash
// es el link de la clienta de ese local.
function readPathSlug(): string | null {
  const base = import.meta.env.BASE_URL;
  const path = window.location.pathname;
  if (!path.startsWith(base)) return null;
  const rest = path.slice(base.length).replace(/\/(index\.html)?$/, "");
  return /^[a-z0-9-]+$/i.test(rest) ? rest.toLowerCase() : null;
}

function readRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, "");
  if (hash === "") {
    const pathSlug = readPathSlug();
    if (pathSlug) return { slug: pathSlug, admin: false, view: false };
  }
  if (hash === "" || hash === "admin") return { slug: null, admin: true, view: false };
  const [slug, section] = hash.split("/");
  return { slug: slug?.trim().toLowerCase() || null, admin: section === "admin", view: section === "ver" };
}

type SalonState = { status: "loading" } | { status: "notFound" } | { status: "error" } | { status: "ready"; salon: PeluqueriaSalon };

export function PeluqueriaApp() {
  const [route, setRoute] = useState(readRoute());
  const [salonState, setSalonState] = useState<SalonState>({ status: "loading" });
  const [session, setSession] = useState<OwnerSession | null>(loadOwnerSession);
  // Estilo de colores del local (lo elige el dueño): se ve en su link y en su
  // panel. En el login generico, el de siempre.
  const readySalon = salonState.status === "ready" ? salonState.salon : null;
  const onLoginScreen = route.admin && !(session && readySalon && session.user.salonSlug === readySalon.slug);
  const activeTheme = route.slug && readySalon && !onLoginScreen ? toSalonTheme(readySalon.theme) : null;
  useEffect(() => {
    applySalonTheme(activeTheme);
  }, [activeTheme]);

  function handleThemeChange(next: SalonTheme) {
    setSalonState((current) => (current.status === "ready" ? { status: "ready", salon: { ...current.salon, theme: next } } : current));
  }

  useEffect(() => {
    function handleHashChange() {
      setRoute(readRoute());
    }
    window.addEventListener("hashchange", handleHashChange);
    // Por si la direccion cambio antes de empezar a escuchar.
    handleHashChange();
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  // Entrada sin local y con sesion: directo a SU panel. Se hace aca (no al
  // dibujar) y actualizando la ruta a mano: antes el cambio de direccion podia
  // pasar sin que nadie lo escuchara y quedaba solo el fondo (01/12/2026).
  const ownSlug = route.slug === null ? (session?.user.salonSlug ?? null) : null;
  useEffect(() => {
    if (!ownSlug) return;
    window.history.replaceState(null, "", `#/${ownSlug}/admin`);
    setRoute(readRoute());
  }, [ownSlug]);

  useEffect(() => {
    let cancelled = false;
    if (!route.slug) return;
    setSalonState({ status: "loading" });
    fetchSalon(route.slug)
      .then((salon) => {
        if (!cancelled) setSalonState({ status: "ready", salon });
      })
      .catch((error) => {
        if (!cancelled) setSalonState({ status: error instanceof PeluqueriaSalonNotFoundError ? "notFound" : "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [route.slug]);

  // Titulo de la pestaña del navegador segun donde este.
  useEffect(() => {
    if (route.slug === null) document.title = "Reservas · Iniciar sesión";
    else if (salonState.status === "ready") document.title = route.admin ? `${salonState.salon.name} · Reservas` : `Reservá tu turno · ${salonState.salon.name}`;
  }, [route, salonState]);

  function handleLoggedIn(next: OwnerSession) {
    saveOwnerSession(next);
    setSession(next);
    // Siempre se lo manda al panel de SU peluqueria.
    window.location.hash = `#/${next.user.salonSlug}/admin`;
  }

  function handleLogout() {
    if (session) void logoutOwner(session.token);
    clearOwnerSession();
    setSession(null);
  }

  // Entrada del dueño sin local en la direccion: login, o directo a su panel.
  if (route.slug === null) {
    if (session) {
      return (
        <div className="peluqueria-page">
          <p className="status-text">Cargando…</p>
        </div>
      );
    }
    return <PeluqueriaLoginPage salon={LOGIN_HEADER} onLoggedIn={handleLoggedIn} />;
  }

  if (salonState.status === "loading") {
    return (
      <div className="peluqueria-page">
        <p className="status-text">Cargando…</p>
      </div>
    );
  }
  if (salonState.status === "notFound" || salonState.status === "error") {
    return (
      <div className="peluqueria-page">
        <header className="peluqueria-header">
          <h1>{salonState.status === "notFound" ? "No encontramos ese link" : "No se pudo cargar"}</h1>
          <p>
            {salonState.status === "notFound"
              ? "Revisá que el link esté bien escrito."
              : "Revisá tu conexión y recargá la página."}
          </p>
        </header>
      </div>
    );
  }

  const { salon } = salonState;

  if (route.admin) {
    const isOwnerOfThisSalon = session && session.user.salonSlug === salon.slug;
    return isOwnerOfThisSalon ? (
      <PeluqueriaAdminPage salon={salon} session={session} onLogout={handleLogout} onThemeChange={handleThemeChange} />
    ) : (
      // El ingreso es SIEMPRE generico (01/12/2026): el logo y el nombre del
      // local aparecen recien con la sesion iniciada (y en su link de clientes).
      <PeluqueriaLoginPage salon={LOGIN_HEADER} onLoggedIn={handleLoggedIn} />
    );
  }

  const isDemo = salon.slug === DEMO_SLUG;
  if (isDemo && route.view) return <DemoReservationsPage salon={salon} />;

  return (
    <>
      <SalonHeader
        salon={salon}
        menu={
          isDemo ? (
            <a className="demo-switch" href={`#/${DEMO_SLUG}/ver`}>
              Ir a administrador
            </a>
          ) : undefined
        }
      />
      <PeluqueriaHomePage salon={salon} />
    </>
  );
}
