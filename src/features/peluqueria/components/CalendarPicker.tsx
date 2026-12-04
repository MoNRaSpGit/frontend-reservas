import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { fetchBusySlots } from "../peluqueria.client";
import { buildSlotsForWeekday, formatDateKey, isSlotInThePast, MONTH_LABELS, WEEKDAY_LABELS } from "../peluqueria.shared";
import type { PeluqueriaSchedule } from "../peluqueria.types";

// "Ver más fechas" (04/12/2026, Lalita: se reserva hasta 60 dias). Calendario
// mensual: dias libres tocables, COMPLETOS en rojo (todos los turnos ocupados)
// y cerrados / fuera de plazo en gris. Pide los ocupados SOLO del mes visible
// (cuidar el consumo de Render), no los 60 dias de una.
const WEEK_HEAD = ["L", "M", "M", "J", "V", "S", "D"];

type Props = {
  slug: string;
  barberId: number;
  schedule: PeluqueriaSchedule;
  firstKey: string; // hoy
  lastKey: string; // ultimo dia reservable
  selectedKey: string;
  onPick: (dateKey: string) => void;
  // Encadenado (04/12/2026): al tocar un horario se va directo a nombre y celular.
  onPickSlot: (dateKey: string, time: string) => void;
  onClose: () => void;
};

function keyToDate(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function CalendarPicker({ slug, barberId, schedule, firstKey, lastKey, selectedKey, onPick, onPickSlot, onClose }: Props) {
  // Paso 2 dentro del mismo cartel: el dia elegido y sus horarios.
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const first = keyToDate(firstKey);
  const last = keyToDate(lastKey);
  const start = keyToDate(selectedKey >= firstKey && selectedKey <= lastKey ? selectedKey : firstKey);
  const [view, setView] = useState({ year: start.getFullYear(), month: start.getMonth() });
  const [busy, setBusy] = useState<Set<string> | null>(null);
  const [error, setError] = useState(false);

  const monthStart = new Date(view.year, view.month, 1);
  const monthEnd = new Date(view.year, view.month + 1, 0);
  const fromKey = formatDateKey(monthStart) < firstKey ? firstKey : formatDateKey(monthStart);
  const toKey = formatDateKey(monthEnd) > lastKey ? lastKey : formatDateKey(monthEnd);
  const canPrev = monthStart > first;
  const canNext = monthEnd < last;

  useEffect(() => {
    let cancelled = false;
    setBusy(null);
    setError(false);
    fetchBusySlots(slug, barberId, fromKey, toKey)
      .then((slots) => {
        if (!cancelled) setBusy(new Set(slots.map((slot) => `${slot.date} ${slot.time}`)));
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, barberId, fromKey, toKey]);

  // Celdas: huecos antes del 1ro (la semana arranca el lunes) + los dias del mes.
  const lead = (monthStart.getDay() + 6) % 7;
  const cells: Array<{ key: string; day: number; state: "free" | "full" | "closed"; } | null> = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= monthEnd.getDate(); day++) {
    const date = new Date(view.year, view.month, day);
    const key = formatDateKey(date);
    const slots = buildSlotsForWeekday(schedule, date.getDay());
    let state: "free" | "full" | "closed" = "closed";
    if (key >= firstKey && key <= lastKey && slots.length > 0) {
      const open = slots.filter((time) => !isSlotInThePast(key, time) && !busy?.has(`${key} ${time}`));
      state = open.length > 0 ? "free" : "full";
    }
    cells.push({ key, day, state });
  }

  function shift(delta: number) {
    const next = new Date(view.year, view.month + delta, 1);
    setView({ year: next.getFullYear(), month: next.getMonth() });
  }

  if (pickedKey) {
    const date = keyToDate(pickedKey);
    const slots = buildSlotsForWeekday(schedule, date.getDay());
    return createPortal(
      <div className="modal-backdrop" role="presentation" onClick={onClose}>
        <div className="modal-card calendar-card" role="dialog" aria-modal="true" aria-label="Elegí un horario" onClick={(event) => event.stopPropagation()}>
          <button type="button" className="calendar-back" onClick={() => setPickedKey(null)}>
            ← Cambiar fecha
          </button>
          <h2 className="calendar-day-title">
            {WEEKDAY_LABELS[date.getDay()]} {date.getDate()} de {MONTH_LABELS[date.getMonth()]}
          </h2>
          <p className="calendar-note">¿A qué hora?</p>
          <div className="slots-grid calendar-slots">
            {slots.map((time) => {
              const isPast = isSlotInThePast(pickedKey, time);
              const isBusy = busy?.has(`${pickedKey} ${time}`) ?? false;
              const disabled = isPast || isBusy;
              return (
                <button key={time} type="button" className={disabled ? "slot-button slot-button-disabled" : "slot-button"} disabled={disabled} onClick={() => onPickSlot(pickedKey, time)}>
                  {time}
                  {isBusy && !isPast ? <span className="slot-busy-label">Ocupado</span> : null}
                </button>
              );
            })}
          </div>
          <div className="modal-actions">
            <button type="button" className="ghost-button" onClick={onClose}>
              Cerrar
            </button>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div className="modal-card calendar-card" role="dialog" aria-modal="true" aria-label="Elegí una fecha" onClick={(event) => event.stopPropagation()}>
        <p className="calendar-note calendar-note-top">Tocá el día que querés</p>
        <div className="calendar-head">
          <button type="button" onClick={() => shift(-1)} disabled={!canPrev} aria-label="Mes anterior">
            ‹
          </button>
          <h2>
            {MONTH_LABELS[view.month]} {view.year}
          </h2>
          <button type="button" onClick={() => shift(1)} disabled={!canNext} aria-label="Mes siguiente">
            ›
          </button>
        </div>

        <div className="calendar-grid">
          {WEEK_HEAD.map((label, index) => (
            <span key={index} className="calendar-weekday">
              {label}
            </span>
          ))}
          {cells.map((cell, index) =>
            cell === null ? (
              <span key={`empty-${index}`} />
            ) : (
              <button
                key={cell.key}
                type="button"
                className={`calendar-day calendar-day-${cell.state}${cell.key === (pickedKey ?? selectedKey) ? " calendar-day-selected" : ""}${cell.key === firstKey ? " calendar-day-today" : ""}`}
                disabled={cell.state !== "free" || busy === null}
                aria-label={`${cell.day} ${cell.state === "full" ? "(completo)" : cell.state === "closed" ? "(cerrado)" : ""}`}
                onClick={() => {
                  setPickedKey(cell.key);
                  onPick(cell.key);
                }}
              >
                {cell.day}
              </button>
            )
          )}
        </div>

        {error ? <p className="modal-error">No se pudieron cargar los horarios. Probá de nuevo.</p> : null}
        {busy === null && !error ? <p className="calendar-note">Cargando…</p> : null}

        <div className="calendar-legend">
          <span>
            <i className="calendar-dot calendar-dot-free" /> Libre
          </span>
          <span>
            <i className="calendar-dot calendar-dot-full" /> Completo
          </span>
          <span>
            <i className="calendar-dot calendar-dot-closed" /> Cerrado
          </span>
        </div>

        <div className="modal-actions">
          <button type="button" className="ghost-button" onClick={onClose}>
            Cerrar
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
