import { useEffect, useState } from "react";
import { SalonHeader } from "./components/SalonHeader";
import { fetchDemoReservations } from "./peluqueria.client";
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
          <a className="demo-switch" href={`#/${salon.slug}`}>
            ← Reservar
          </a>
        }
      />
      <div className="peluqueria-page">
        <header className="peluqueria-header">
          <h1>
            Ver <span className="grad">reservas</span>
          </h1>
        </header>

        {failed ? <p className="status-text status-error">No se pudieron cargar las reservas.</p> : null}
        {!reservations && !failed ? <p className="status-text">Cargando…</p> : null}
        {reservations && reservations.length === 0 ? <p className="status-text">Todavía no hay reservas.</p> : null}

        <ul className="res-list">
          {(reservations ?? []).map((reservation, index) => (
            <li key={reservation.id} className={index === 0 ? "res-card res-card-fresh" : "res-card"}>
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
    </>
  );
}
