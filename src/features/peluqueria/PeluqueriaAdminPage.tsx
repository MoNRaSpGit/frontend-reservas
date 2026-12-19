import { useCallback, useEffect, useState } from "react";
import { GalleryAdmin } from "./components/GalleryTab";
import { OptionalSlotsCard } from "./components/OptionalSlotsCard";
import { AddTurnModal } from "./components/AddTurnModal";
import { CancelTurnModal } from "./components/CancelTurnModal";
import { RealPanel } from "./components/RealPanel";
import { SalonHeader } from "./components/SalonHeader";
import { ServicesPanel } from "./components/ServicesPanel";
import { SettingsPanel } from "./components/SettingsPanel";
import { ReservationsView } from "./components/ReservationsView";
import { ShareLinkCard } from "./components/ShareLinkCard";
import { ThemeModal } from "./components/ThemeModal";
import { UserMenu } from "./components/UserMenu";
import salonPages from "./salonPages.json";
import { fetchAdminReservations, PeluqueriaUnauthorizedError, saveTheme, type ClientCancellation } from "./peluqueria.client";
import { readLastSeen, readLastSeenCancel, readSeenIds, saveLastSeenCancel, saveSeenIds, type OwnerSession } from "./peluqueria.session";
import { workerWord } from "./peluqueria.shared";
import { toSalonTheme, type SalonTheme } from "./peluqueria.theme";
import type { PeluqueriaReservation, PeluqueriaSalon } from "./peluqueria.types";

// Panel del dueño de UNA peluqueria (el servidor solo le devuelve las reservas
// de su local). Avisos DENTRO de la app: un circulito rojo con la cantidad de
// reservas nuevas desde la ultima vez que entró; apenas carga, quedan marcadas
// como vistas. No depende de permisos del navegador.
const REFRESH_MS = 15_000;

// SOLO EN EL LOCAL DEMO (25/11/2026, pedido explicito): el panel muestra la
// proxima reserva de cada peluquero, para no llenar la pantalla mientras se
// muestra. Los locales reales ven TODAS sus reservas (01/12/2026).
const ONE_PER_BARBER_SLUG = "demo";

function keepNextPerBarber(items: PeluqueriaReservation[]): PeluqueriaReservation[] {
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const next = new Map<string, PeluqueriaReservation>();
  for (const item of items) {
    if (item.date < todayKey) continue;
    const current = next.get(item.peluquero);
    if (!current || `${item.date} ${item.time}` < `${current.date} ${current.time}`) next.set(item.peluquero, item);
  }
  return [...next.values()];
}

export function PeluqueriaAdminPage({ salon, session, onLogout, onThemeChange, onSalonRefresh }: { salon: PeluqueriaSalon; session: OwnerSession; onLogout: () => void; onThemeChange: (theme: SalonTheme) => void; onSalonRefresh?: () => void }) {
  const [showThemes, setShowThemes] = useState(false);
  const [themeSaving, setThemeSaving] = useState(false);
  const [themeError, setThemeError] = useState<string | null>(null);

  async function pickTheme(next: SalonTheme) {
    const previous = toSalonTheme(salon.theme);
    onThemeChange(next); // se ve al instante
    setThemeSaving(true);
    setThemeError(null);
    try {
      await saveTheme(session.token, next);
    } catch (error) {
      onThemeChange(previous);
      if (error instanceof PeluqueriaUnauthorizedError) onLogout();
      else setThemeError(error instanceof Error ? error.message : "No se pudo guardar el estilo.");
    } finally {
      setThemeSaving(false);
    }
  }
  const [reservations, setReservations] = useState<PeluqueriaReservation[] | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [tab, setTab] = useState<"reservas" | "panel" | "link" | "config" | "trabajos">("reservas");
  // "Nuevo" se calcula contra lo ultimo visto ANTES de esta visita: durante la
  // visita sigue resaltado y la proxima vez que entre ya no aparece.
  const [lastSeenId] = useState(() => readLastSeen(salon.slug));
  // Cancelaciones de clientas (04/12/2026): mismo criterio que las reservas nuevas.
  const [lastSeenCancelId] = useState(() => readLastSeenCancel(salon.slug));
  // La campanita descuenta las cancelaciones recien cuando abre el cartel (04/12/2026).
  const [cancelSeenUpTo, setCancelSeenUpTo] = useState(lastSeenCancelId);
  const [cancellations, setCancellations] = useState<ClientCancellation[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [ownIds, setOwnIds] = useState<number[]>([]);
  // Avisos por dia (04/12/2026): una reserva nueva queda "sin ver" hasta que
  // el dueño abre su dia. Las que abrio en esta visita siguen con "NUEVA".
  const [seenIds, setSeenIds] = useState<number[]>(() => readSeenIds(salon.slug));
  const [seenNow, setSeenNow] = useState<number[]>([]);
  const markSeen = useCallback(
    (ids: number[]) => {
      setSeenIds((current) => {
        const next = [...new Set([...current, ...ids])];
        saveSeenIds(salon.slug, next);
        return next;
      });
      setSeenNow((current) => [...current, ...ids]);
    },
    [salon.slug]
  );
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [toCancel, setToCancel] = useState<PeluqueriaReservation | null>(null);

  const load = useCallback(() => {
    fetchAdminReservations(session.token)
      .then(({ reservations: items, cancellations: cancels }) => {
        setReservations(items);
        setCancellations(cancels);
        setErrorMessage(null);
      })
      .catch((error) => {
        if (error instanceof PeluqueriaUnauthorizedError) onLogout();
        else setErrorMessage("No se pudieron cargar las reservas.");
      });
  }, [session.token, salon.slug, onLogout]);

  useEffect(() => {
    load();
    // Con la pantalla oculta no se consulta; al volver, se actualiza al toque.
    const refresh = () => {
      if (!document.hidden) load();
    };
    const interval = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  const visibleReservations = reservations && salon.slug === ONE_PER_BARBER_SLUG ? keepNextPerBarber(reservations) : reservations;
  // Los que carga el dueño no cuentan como "reserva nueva".
  const nowForSeen = new Date();
  const todayForSeen = `${nowForSeen.getFullYear()}-${String(nowForSeen.getMonth() + 1).padStart(2, "0")}-${String(nowForSeen.getDate()).padStart(2, "0")}`;
  const fresh = (visibleReservations ?? []).filter(
    (reservation) => reservation.id > lastSeenId && reservation.date >= todayForSeen && !ownIds.includes(reservation.id) && !seenIds.includes(reservation.id)
  );
  const unseenIds = new Set(fresh.map((reservation) => reservation.id));
  const freshIds = new Set([...unseenIds, ...seenNow]);
  const freshCancels = cancellations.filter((item) => item.id > lastSeenCancelId);
  const unseenCancels = cancellations.filter((item) => item.id > cancelSeenUpTo);
  const bellCount = fresh.length + unseenCancels.length;

  const ownerName = session.user.username.charAt(0).toUpperCase() + session.user.username.slice(1);
  const nowDate = new Date();
  const todayKey = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, "0")}-${String(nowDate.getDate()).padStart(2, "0")}`;
  const todayCount = (reservations ?? []).filter((reservation) => reservation.date === todayKey).length;
  const todaySummary = !reservations ? "Cargando tu agenda…" : todayCount === 0 ? "Hoy no tenés turnos. ¡Buen momento para mandar tu link!" : todayCount === 1 ? "Hoy tenés 1 turno." : `Hoy tenés ${todayCount} turnos.`;

  return (
    <>
      <SalonHeader salon={salon} menu={<UserMenu username={session.user.username} initials={(salonPages as Record<string, { initials?: string }>)[salon.slug]?.initials} onConfig={() => setTab("config")} onAppearance={() => { setThemeError(null); setShowThemes(true); }} onLogout={onLogout} />} />
      {showThemes ? (
        <ThemeModal theme={toSalonTheme(salon.theme)} saving={themeSaving} errorMessage={themeError} onPick={(next) => void pickTheme(next)} onClose={() => setShowThemes(false)} />
      ) : null}
      <div className="peluqueria-page">
        <header className={tab === "reservas" ? "peluqueria-header admin-header welcome-hero" : "peluqueria-header admin-header"}>
          {tab === "reservas" ? (
            <div className="welcome-text">
              <span className="welcome-hello">¡Hola, {ownerName}! 👋</span>
              <h1>
                Bienvenido a <span className="grad">{salon.name}</span>
              </h1>
              <p>{todaySummary}</p>
            </div>
          ) : (
            <div>
              <h1>{tab === "config" ? "Configuración" : tab === "panel" ? "Panel de control" : tab === "trabajos" ? "Mis trabajos" : "Link para clientes"}</h1>
              <p>{tab === "config" ? `Horarios, días cerrados y activaciones.` : tab === "panel" ? "Cómo viene tu trabajo." : tab === "trabajos" ? "Las fotos que ven tus clientes." : "Lo que le mandás a tus clientes."}</p>
            </div>
          )}
          <div className="admin-header-actions">
            <div className="bell" aria-label={`${bellCount} avisos nuevos`}>
              <span className="bell-icon" aria-hidden="true">
                🔔
              </span>
              {bellCount > 0 ? <span className="bell-badge">{bellCount > 99 ? "99+" : bellCount}</span> : null}
            </div>
          </div>
        </header>

        <nav className="admin-tabs" aria-label="Secciones">
          <button type="button" className={tab === "reservas" ? "admin-tab admin-tab-active" : "admin-tab"} onClick={() => setTab("reservas")}>
            Reservas
          </button>
          <button type="button" className={tab === "panel" ? "admin-tab admin-tab-active" : "admin-tab"} onClick={() => setTab("panel")}>
            Panel de control
          </button>
          {salon.galleryEnabled ? (
            <button type="button" className={tab === "trabajos" ? "admin-tab admin-tab-active" : "admin-tab"} onClick={() => setTab("trabajos")}>
              Mis trabajos
            </button>
          ) : null}
          <button type="button" className={tab === "link" ? "admin-tab admin-tab-active" : "admin-tab"} onClick={() => setTab("link")}>
            Link
          </button>
        </nav>

        {/* El panel usa TODAS las reservas del local, no las filtradas. */}
        {tab === "panel" ? (
          reservations ? (
            salon.services?.length ? (
              <ServicesPanel services={salon.services} showSunday={Boolean(salon.schedule.days["0"]?.length)} reservations={reservations} />
            ) : (
              <RealPanel salonSlug={salon.slug} barbers={salon.barbers} showSunday={Boolean(salon.schedule.days["0"]?.length)} reservations={reservations} />
            )
          ) : (
            <p className="status-text">{errorMessage ?? "Cargando..."}</p>
          )
        ) : null}

        {tab === "trabajos" ? <GalleryAdmin token={session.token} onUnauthorized={onLogout} /> : null}

        {tab === "link" ? <ShareLinkCard token={session.token} slug={salon.slug} salonName={salon.name} /> : null}

        {tab === "config" ? <SettingsPanel token={session.token} worker={workerWord(salon.name)} onUnauthorized={onLogout} onSalonChanged={onSalonRefresh} /> : null}

        {tab === "reservas" && reservations ? (
          <button
            type="button"
            className="primary-button add-turn-button"
            onClick={() => {
              setSavedMessage(null);
              setIsAdding(true);
              load();
            }}
          >
            + Agregar turno
          </button>
        ) : null}
        {tab === "reservas" && savedMessage ? <p className="confirmed-banner">✔ {savedMessage}</p> : null}
        {toCancel ? (
          <CancelTurnModal
            token={session.token}
            reservation={toCancel}
            onClose={() => setToCancel(null)}
            onCancelled={() => {
              setReservations((current) => current?.filter((item) => item.id !== toCancel.id) ?? current);
              setSavedMessage(`Turno cancelado: ${toCancel.clientName}, ${toCancel.time}`);
              setToCancel(null);
              load();
            }}
            onUnauthorized={onLogout}
          />
        ) : null}
        {isAdding && reservations ? (
          <AddTurnModal
            salon={salon}
            token={session.token}
            reservations={reservations}
            onClose={() => setIsAdding(false)}
            onSaved={(id, summary) => {
              setOwnIds((current) => [...current, id]);
              markSeen([id]);
              setSavedMessage(`Agendado: ${summary}`);
              setIsAdding(false);
              load();
            }}
            onReload={load}
            onUnauthorized={onLogout}
          />
        ) : null}

        {tab === "reservas" && freshCancels.length > 0 ? (
          // Siempre plegado (04/12/2026): una sola fila; al tocarla se ven las cancelaciones.
          <details
            className="cancel-banner"
            onToggle={(event) => {
              if (!event.currentTarget.open) return;
              const maxCancel = cancellations.reduce((max, item) => Math.max(max, item.id), 0);
              setCancelSeenUpTo(maxCancel);
              saveLastSeenCancel(salon.slug, maxCancel);
            }}
          >
            <summary>
              ❌ <strong>{freshCancels.length === 1 ? "1 cancelación" : `${freshCancels.length} cancelaciones`}</strong>{unseenCancels.length > 0 ? <i className="res-day-dot cancel-dot" aria-label="Sin ver" /> : null}
            </summary>
            {freshCancels.map((item) => (
              <p key={item.id}>Canceló su turno: {item.detail}</p>
            ))}
          </details>
        ) : null}

        {tab === "reservas" && fresh.length > 0 ? (
          <p className="fresh-banner">
            <strong>{fresh.length === 1 ? "1 reserva nueva" : `${fresh.length} reservas nuevas`}</strong> sin ver: tocá el día con el puntito rojo
          </p>
        ) : tab === "reservas" && reservations && freshCancels.length === 0 ? (
          <p className="status-text fresh-empty">✔ Estás al día, no hay reservas nuevas.</p>
        ) : null}

        {tab === "reservas" && errorMessage ? <p className="status-text status-error">{errorMessage}</p> : null}
        {tab === "reservas" && !reservations && !errorMessage ? <p className="status-text">Cargando...</p> : null}

        {tab === "reservas" && reservations ? (
          <OptionalSlotsCard salon={salon} token={session.token} onUnauthorized={onLogout} />
        ) : null}

        {tab === "reservas" && reservations ? (
          <ReservationsView
            reservations={visibleReservations ?? reservations}
            freshIds={freshIds}
            unseenIds={unseenIds}
            onSeen={markSeen}
            salonName={salon.name}
            onGoToLink={() => setTab("link")}
            onCancel={(reservation) => {
              setSavedMessage(null);
              setToCancel(reservation);
            }}
          />
        ) : null}
      </div>
    </>
  );
}
