import { useEffect, useMemo, useState } from "react";
import { fetchClosedSlots, PeluqueriaUnauthorizedError, setClosedSlot } from "../peluqueria.client";
import { buildSlotsForWeekday, buildUpcomingSalonDays } from "../peluqueria.shared";
import type { PeluqueriaReservation, PeluqueriaSalon } from "../peluqueria.types";

const DAYS_SHOWN = 7;

function addMinutes(time: string, minutes: number): string {
  const [hour, minute] = time.split(":").map(Number);
  const total = hour * 60 + minute + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function hourLabel(time: string): string {
  const [hour, minute] = time.split(":").map(Number);
  return minute === 0 ? String(hour) : `${hour}:${String(minute).padStart(2, "0")}`;
}

// Turnos "activables" (03/12/2026, pedido de Lalita): un horario que la dueña
// abre o cierra cada dia. Cerrado = para las clientas aparece ocupado.
// Por defecto esta abierto.
export function OptionalSlotsCard({
  salon,
  token,
  reservations,
  onUnauthorized
}: {
  salon: PeluqueriaSalon;
  token: string;
  reservations: PeluqueriaReservation[];
  onUnauthorized: () => void;
}) {
  const optionalTimes = salon.schedule.optionalTimes ?? [];
  const days = useMemo(() => buildUpcomingSalonDays(salon.schedule).slice(0, DAYS_SHOWN), [salon.schedule]);
  const [closed, setClosed] = useState<Set<string> | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const from = days[0]?.dateKey;
  const to = days[days.length - 1]?.dateKey;

  useEffect(() => {
    if (!from || !to || optionalTimes.length === 0) return;
    let cancelled = false;
    fetchClosedSlots(token, from, to)
      .then((slots) => {
        if (!cancelled) setClosed(new Set(slots.map((slot) => `${slot.date} ${slot.time}`)));
      })
      .catch((reason) => {
        if (reason instanceof PeluqueriaUnauthorizedError) onUnauthorized();
        else if (!cancelled) setError("No se pudieron cargar los turnos.");
      });
    return () => {
      cancelled = true;
    };
  }, [token, from, to, optionalTimes.length, onUnauthorized]);

  if (optionalTimes.length === 0 || days.length === 0) return null;

  async function toggle(date: string, time: string) {
    if (!closed || busyKey) return;
    const key = `${date} ${time}`;
    const nextClosed = !closed.has(key);
    setBusyKey(key);
    setError(null);
    try {
      await setClosedSlot(token, date, time, nextClosed);
      setClosed((current) => {
        const copy = new Set(current);
        if (nextClosed) copy.add(key);
        else copy.delete(key);
        return copy;
      });
    } catch (reason) {
      if (reason instanceof PeluqueriaUnauthorizedError) onUnauthorized();
      else setError(reason instanceof Error ? reason.message : "No se pudo guardar.");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <section className="optional-slots-card">
      {optionalTimes.map((time) => (
        <div key={time}>
          <h3>
            Turno de {hourLabel(time)} a {hourLabel(addMinutes(time, salon.schedule.slotMinutes))}
          </h3>
          <p className="hint">Tocá un día para abrirlo o cerrarlo. Cerrado, a tus clientas les aparece ocupado.</p>
          {!closed && !error ? <p className="status-text">Cargando...</p> : null}
          {closed ? (
            <div className="optional-slots-days">
              {days
                .filter((day) => buildSlotsForWeekday(salon.schedule, day.weekday).includes(time))
                .map((day) => {
                  const key = `${day.dateKey} ${time}`;
                  const booked = reservations.find((item) => item.date === day.dateKey && item.time === time);
                  const isClosed = closed.has(key);
                  const label = `${day.weekdayLabel.slice(0, 3)} ${day.dayNumber}`;
                  if (booked) {
                    return (
                      <span key={key} className="optional-slot optional-slot-booked">
                        {label} · Reservado
                      </span>
                    );
                  }
                  return (
                    <button
                      key={key}
                      type="button"
                      className={isClosed ? "optional-slot optional-slot-closed" : "optional-slot optional-slot-open"}
                      disabled={busyKey === key}
                      onClick={() => void toggle(day.dateKey, time)}
                    >
                      {label} · {busyKey === key ? "..." : isClosed ? "Cerrado" : "Abierto"}
                    </button>
                  );
                })}
            </div>
          ) : null}
        </div>
      ))}
      {error ? <p className="status-text status-error">{error}</p> : null}
    </section>
  );
}
