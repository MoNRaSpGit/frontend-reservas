import { useEffect, useState } from "react";
import { DemoPanel } from "./components/DemoPanel";
import { SalonHeader } from "./components/SalonHeader";
import { UserMenu } from "./components/UserMenu";
import { AddTurnModal } from "./components/AddTurnModal";
import { CancelTurnModal } from "./components/CancelTurnModal";
import { fetchDemoReservations, resetDemoReservations } from "./peluqueria.client";
import type { PeluqueriaReservation, PeluqueriaSalon } from "./peluqueria.types";

// "Ver reservas" de la DEMO (30/11/2026): sin login y sin carteles, para
// reservar desde el link y ver al toque como llega. La ultima va arriba.
const REFRESH_MS = 5_000;
const WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function dayLabel(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return `${WEEKDAYS[new Date(year, month - 1, day).getDay()]} ${day} ${MONTHS[month - 1]}`;
}

export function DemoReservationsPage({ salon }: { salon: PeluqueriaSalon }) {
  const [reservations, setReservations] = useState<PeluqueriaReservation[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<"reservas" | "panel">("reservas");
  // 03/12/2026: agendar a mano (como Olympia) y resetear para dejarla limpia.
  const [adding, setAdding] = useState(false);
  const [cancelling, setCancelling] = useState<PeluqueriaReservation | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function reload() {
    fetchDemoReservations()
      .then((items) => {
        setReservations(items);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }

  async function doReset() {
    if (!window.confirm("¿Borrar todas las reservas de la demo?")) return;
    try {
      await resetDemoReservations();
      setNotice("Listo, la demo quedó sin reservas.");
      reload();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo resetear.");
    }
  }

  useEffect(() => {
    let cancelled = false;
    function load() {
      // Con la pantalla oculta no se consulta nada.
      if (document.hidden) return;
      fetchDemoReservations()
        .then((items) => {
          if (cancelled) return;
          setReservations(items);
          setFailed(false);
        })
        .catch(() => {
          if (!cancelled) setFailed(true);
        });
    }
    load();
    const interval = window.setInterval(load, REFRESH_MS);
    document.addEventListener("visibilitychange", load);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);

  return (
    <>
      <SalonHeader
        salon={salon}
        menu={
          <div className="demo-header-actions">
            {/* 03/12/2026: volver a la vista del cliente del cliente (reservar). */}
            <a className="demo-switch" href={`#/${salon.slug}`}>
              ← Ver como cliente
            </a>
            <UserMenu username="Demo" onReset={() => void doReset()} onLogout={() => (window.location.hash = `#/${salon.slug}`)} />
          </div>
        }
      />
      <div className="peluqueria-page demo-with-bar">
        <header className="peluqueria-header">
          <h1>
            {tab === "reservas" ? "Ver " : "Panel de "}
            <span className="grad">{tab === "reservas" ? "reservas" : "control"}</span>
          </h1>
        </header>

        <nav className="admin-tabs" aria-label="Secciones">
          <button type="button" className={tab === "reservas" ? "admin-tab admin-tab-active" : "admin-tab"} onClick={() => setTab("reservas")}>
            Reservas
          </button>
          <button type="button" className={tab === "panel" ? "admin-tab admin-tab-active" : "admin-tab"} onClick={() => setTab("panel")}>
            Panel de control
          </button>
        </nav>

        {tab === "panel" ? <DemoPanel /> : null}

        {notice ? <p className="status-text">{notice}</p> : null}

        {tab === "reservas" && failed ? <p className="status-text status-error">No se pudieron cargar las reservas.</p> : null}
        {tab === "reservas" && !reservations && !failed ? <p className="status-text">Cargando…</p> : null}
        {tab === "reservas" && reservations && reservations.length === 0 ? <p className="status-text">Todavía no hay reservas.</p> : null}

        <ul className="res-list">
          {(tab === "reservas" ? (reservations ?? []) : []).map((reservation, index) => (
            <li key={reservation.id} className={index === 0 ? "res-card res-card-fresh" : "res-card"}>
              <button type="button" className="res-cancel" aria-label={`Cancelar el turno de ${reservation.clientName}`} onClick={() => setCancelling(reservation)}>
                ✕
              </button>
              <div className="res-time">{reservation.time}</div>
              <div className="res-info">
                <strong className="res-name">
                  {reservation.clientName}
                  {index === 0 ? <span className="new-pill">ÚLTIMA</span> : null}
                </strong>
                <span className="res-meta">
                  {dayLabel(reservation.date)} · con {reservation.peluquero}
                </span>
                <span className="res-meta">{reservation.clientPhone}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
      {/* 03/12/2026: un solo boton abajo, a lo ancho, en Reservas y en Panel. */}
      <div className="demo-add-bar">
        <button type="button" className="primary-button" onClick={() => setAdding(true)}>
          + Agregar reserva
        </button>
      </div>
      {cancelling ? (
        <CancelTurnModal
          token={null}
          reservation={cancelling}
          onClose={() => setCancelling(null)}
          onCancelled={() => {
            setCancelling(null);
            setNotice("Turno cancelado.");
            reload();
          }}
          onUnauthorized={() => setCancelling(null)}
        />
      ) : null}
      {adding ? (
        <AddTurnModal
          salon={salon}
          token={null}
          reservations={reservations ?? []}
          onClose={() => setAdding(false)}
          onSaved={(_id, summary) => {
            setAdding(false);
            setNotice("Turno agendado: " + summary);
            reload();
          }}
          onReload={reload}
          onUnauthorized={() => setAdding(false)}
        />
      ) : null}
    </>
  );
}
