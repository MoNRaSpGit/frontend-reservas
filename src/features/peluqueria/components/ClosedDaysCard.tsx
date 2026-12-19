import { useState } from "react";
import { PeluqueriaUnauthorizedError, setClosedDay } from "../peluqueria.client";
import { buildSlotsForWeekday, formatDateKey, MONTH_LABELS, WEEKDAY_LABELS } from "../peluqueria.shared";
import type { PeluqueriaSchedule } from "../peluqueria.types";

// "Días que no trabajo" (19/12/2026, pedido explicito): el dueño toca una fecha del calendario (ej. 25
// de diciembre) y queda cerrada: el link la muestra Cerrado y nadie puede reservar. Tocarla de nuevo
// la vuelve a abrir. Los turnos que ya habia ese dia NO se borran: se le avisa para que los llame.
const WEEK_HEAD = ["L", "M", "M", "J", "V", "S", "D"];
const MONTHS_AHEAD = 6;

type Props = {
  token: string;
  schedule: PeluqueriaSchedule;
  closedDates: string[];
  onChange: (closedDates: string[]) => void;
  onUnauthorized: () => void;
};

function prettyDate(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return `${WEEKDAY_LABELS[date.getDay()]} ${day} de ${MONTH_LABELS[date.getMonth()]}`;
}

export function ClosedDaysCard({ token, schedule, closedDates, onChange, onUnauthorized }: Props) {
  const today = new Date();
  const todayKey = formatDateKey(today);
  const [offset, setOffset] = useState(0);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "warn" | "error"; text: string } | null>(null);
  const closed = new Set(closedDates);

  const monthStart = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
  const lead = (monthStart.getDay() + 6) % 7;
  const cells: Array<{ key: string; day: number; past: boolean; worksThatWeekday: boolean } | null> = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= monthEnd.getDate(); day++) {
    const date = new Date(monthStart.getFullYear(), monthStart.getMonth(), day);
    const key = formatDateKey(date);
    cells.push({ key, day, past: key < todayKey, worksThatWeekday: buildSlotsForWeekday(schedule, date.getDay()).length > 0 });
  }

  async function toggle(key: string) {
    if (saving) return;
    const willClose = !closed.has(key);
    setSaving(key);
    setMessage(null);
    try {
      const result = await setClosedDay(token, key, willClose);
      onChange(result.closedDates);
      if (willClose && result.reservationsThatDay > 0) {
        setMessage({
          kind: "warn",
          text: `${prettyDate(key)} quedó cerrado. Ojo: ya tenías ${result.reservationsThatDay} ${result.reservationsThatDay === 1 ? "turno" : "turnos"} ese día. No se borran: avisales.`
        });
      } else {
        setMessage({ kind: "ok", text: willClose ? `${prettyDate(key)} quedó cerrado. Nadie puede reservar ese día.` : `${prettyDate(key)} vuelve a estar abierto.` });
      }
    } catch (error) {
      if (error instanceof PeluqueriaUnauthorizedError) onUnauthorized();
      else setMessage({ kind: "error", text: error instanceof Error ? error.message : "No se pudo guardar el día." });
    } finally {
      setSaving(null);
    }
  }

  const upcoming = closedDates.filter((key) => key >= todayKey);

  return (
    <div className="closed-days">
      <div className="closed-days-head">
        <button type="button" className="settings-btn" disabled={offset === 0} onClick={() => setOffset((value) => value - 1)} aria-label="Mes anterior">
          ‹
        </button>
        <strong>
          {MONTH_LABELS[monthStart.getMonth()]} {monthStart.getFullYear()}
        </strong>
        <button type="button" className="settings-btn" disabled={offset >= MONTHS_AHEAD} onClick={() => setOffset((value) => value + 1)} aria-label="Mes siguiente">
          ›
        </button>
      </div>
      <div className="closed-days-grid">
        {WEEK_HEAD.map((label, index) => (
          <span key={index} className="closed-days-weekday">
            {label}
          </span>
        ))}
        {cells.map((cell, index) =>
          cell === null ? (
            <span key={"x" + index} />
          ) : (
            <button
              key={cell.key}
              type="button"
              className={
                "closed-days-cell" +
                (closed.has(cell.key) ? " is-closed" : "") +
                (!cell.worksThatWeekday ? " is-off" : "") +
                (cell.key === todayKey ? " is-today" : "")
              }
              disabled={cell.past || !cell.worksThatWeekday || saving !== null}
              aria-pressed={closed.has(cell.key)}
              aria-label={`${cell.day}${closed.has(cell.key) ? " (no trabajo)" : ""}`}
              onClick={() => void toggle(cell.key)}
            >
              {saving === cell.key ? "…" : cell.day}
            </button>
          )
        )}
      </div>
      <p className="settings-hint">Tocá un día para marcar que no trabajás (queda en rojo). Tocalo de nuevo para abrirlo. Los días que ya cerrás todas las semanas aparecen en gris.</p>
      {message ? <p className={message.kind === "error" ? "status-text status-error" : message.kind === "warn" ? "status-text closed-days-warn" : "status-text settings-ok"}>{message.text}</p> : null}
      {upcoming.length > 0 ? (
        <ul className="closed-days-list">
          {upcoming.map((key) => (
            <li key={key}>
              <span>🚫 {prettyDate(key)}</span>
              <button type="button" className="settings-link" disabled={saving !== null} onClick={() => void toggle(key)}>
                Abrir
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
