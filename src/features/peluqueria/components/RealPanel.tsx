import { useState } from "react";
import { loadCutPrice, saveCutPrice } from "../peluqueria.session";
import { formatDateKey } from "../peluqueria.shared";
import type { PeluqueriaReservation } from "../peluqueria.types";
import { money, PanelView } from "./PanelView";
import { dayName, shortDate } from "./panelDates";

// Panel de control REAL (01/12/2026): sale de las reservas del local. Cuenta
// como corte hecho cada turno que ya paso (la app no sabe si falto alguien);
// los que estan por venir no suman todavia. El precio lo pone el dueño y queda
// en su celular.
const WEEKS = 6;
const MOVES = 8;

function parseSlot(reservation: PeluqueriaReservation) {
  const [year, month, day] = reservation.date.split("-").map(Number);
  const [hour, minute] = reservation.time.split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute);
}

export function RealPanel({ salonSlug, reservations }: { salonSlug: string; reservations: PeluqueriaReservation[] }) {
  const [priceText, setPriceText] = useState(() => String(loadCutPrice(salonSlug)));
  const price = Number(priceText) || 0;

  const now = new Date();
  const monday = (offset: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + offset * 7);
  const done = reservations.filter((reservation) => parseSlot(reservation) <= now);
  const upcoming = reservations.length - done.length;

  const weeks = Array.from({ length: WEEKS }, (_, index) => {
    const start = monday(index - WEEKS + 1);
    const from = formatDateKey(start);
    const to = formatDateKey(monday(index - WEEKS + 2));
    const cuts = done.filter((reservation) => reservation.date >= from && reservation.date < to).length;
    return { label: shortDate(start), cuts, total: cuts * price };
  });
  const thisWeek = weeks[weeks.length - 1];
  const lastFourCuts = weeks.slice(-4).reduce((sum, week) => sum + week.cuts, 0);

  // Lo ultimo que se reservo, primero.
  const latest = [...reservations].sort((a, b) => b.id - a.id).slice(0, MOVES);

  return (
    <PanelView
      note={
        <>
          <label className="price-row">
            <span>Precio del corte $</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={priceText}
              onChange={(event) => {
                const next = event.target.value.slice(0, 6);
                setPriceText(next);
                if (Number(next) > 0) saveCutPrice(salonSlug, Number(next));
              }}
            />
          </label>
          {upcoming === 1 ? "1 turno por venir" : `${upcoming} turnos por venir`} · suman cuando pasa la hora
        </>
      }
      tiles={[
        { label: "Esta semana", total: thisWeek.total, cuts: thisWeek.cuts },
        { label: "Últimas 4 semanas", total: lastFourCuts * price, cuts: lastFourCuts }
      ]}
      weeks={weeks}
      emptyMoves="Todavía no hay reservas. Cuando lleguen, aparecen acá."
      moves={latest.map((reservation) => {
        const slot = parseSlot(reservation);
        const pending = slot > now;
        return {
          key: String(reservation.id),
          title: `Reserva del ${dayName(slot)} ${shortDate(slot)}`,
          detail: `${reservation.time} · ${reservation.clientName} con ${reservation.peluquero}`,
          amount: pending ? "Por venir" : `+${money(price)}`,
          pending
        };
      })}
    />
  );
}
