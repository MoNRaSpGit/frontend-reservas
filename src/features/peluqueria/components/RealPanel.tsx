import { useState } from "react";
import { loadCutPrice, saveCutPrice } from "../peluqueria.session";
import type { PeluqueriaBarber, PeluqueriaReservation } from "../peluqueria.types";
import { money, PanelView } from "./PanelView";
import { dayName, shortDate } from "./panelDates";

// Panel de control REAL (01/12/2026): sale de las reservas del local. Cuenta
// como corte hecho cada turno que ya paso (la app no sabe si falto alguien);
// los que estan por venir no suman todavia. El precio lo pone el dueño y queda
// en su celular.
const MOVES = 8;

function parseSlot(reservation: PeluqueriaReservation) {
  const [year, month, day] = reservation.date.split("-").map(Number);
  const [hour, minute] = reservation.time.split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute);
}

const barberKey = (reservation: PeluqueriaReservation) => String(reservation.barberId ?? reservation.peluquero);

type RealPanelProps = {
  salonSlug: string;
  barbers: PeluqueriaBarber[];
  showSunday: boolean;
  reservations: PeluqueriaReservation[];
};

export function RealPanel({ salonSlug, barbers, showSunday, reservations }: RealPanelProps) {
  const [priceText, setPriceText] = useState(() => String(loadCutPrice(salonSlug)));
  const price = Number(priceText) || 0;

  const now = new Date();
  const done = reservations.filter((reservation) => parseSlot(reservation) <= now);
  const upcoming = reservations.length - done.length;

  // Los barberos activos, mas los que ya no estan pero tienen cortes hechos.
  const series = new Map(barbers.map((barber) => [String(barber.id), barber.name]));
  for (const reservation of done) if (!series.has(barberKey(reservation))) series.set(barberKey(reservation), reservation.peluquero);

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
      barbers={[...series].map(([key, name]) => ({ key, name }))}
      cuts={done.map((reservation) => ({ date: reservation.date, barberKey: barberKey(reservation) }))}
      price={price}
      showSunday={showSunday}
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
