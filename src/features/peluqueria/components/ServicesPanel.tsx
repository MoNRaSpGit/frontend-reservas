import { useState } from "react";
import { formatDateKey } from "../peluqueria.shared";
import type { PeluqueriaReservation, PeluqueriaServiceItem } from "../peluqueria.types";
import { money } from "./PanelView";
import { dayName, shortDate } from "./panelDates";

// Panel de control para locales CON SERVICIOS (03/12/2026, ej. Lalita Nails).
// Nada de "cortes" ni precio a mano: cuenta lo que se hizo (manos, pies, manos
// y pies) y la plata sale del precio guardado en cada reserva. Cuenta como
// hecho cada turno que ya paso; los que vienen no suman todavia.
// Los locales sin servicios (barberias) siguen con RealPanel.

// items: lo que se muestra; named: solo los servicios con tipo (para el ranking).
type Parsed = { kind: string; items: string[]; named: string[]; amount: number };

// "Manos: Soft gel + Pies: Pedicuría · $1150" | "Manos + Pies" | null
function parseService(service: string | null | undefined, groups: string[]): Parsed {
  if (!service) return { kind: "Sin elegir", items: [], named: [], amount: 0 };
  const [body, price] = service.split(" · $");
  const parts = body.split(" + ").map((part) => part.trim()).filter(Boolean);
  const used = new Set<string>();
  const items: string[] = [];
  const named: string[] = [];
  for (const part of parts) {
    const colon = part.indexOf(": ");
    const group = colon >= 0 ? part.slice(0, colon) : part;
    used.add(group);
    items.push(colon >= 0 ? part.slice(colon + 2) : group);
    if (colon >= 0) named.push(part.slice(colon + 2));
  }
  const ordered = groups.filter((group) => used.has(group));
  const kind = ordered.length === 0 ? "Otro" : ordered.length === 1 ? ordered[0] : `${ordered[0]} y ${ordered.slice(1).join(" y ").toLowerCase()}`;
  return { kind, items, named, amount: Number(price) || 0 };
}

function parseSlot(reservation: PeluqueriaReservation) {
  const [year, month, day] = reservation.date.split("-").map(Number);
  const [hour, minute] = reservation.time.split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute);
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const turnsText = (count: number) => (count === 1 ? "1 turno" : `${count} turnos`);

// Curva suave que pasa por todos los puntos (Catmull-Rom -> Bezier), sin
// pasarse por debajo de la base.
function smoothPath(points: { x: number; y: number }[], base: number) {
  if (points.length === 0) return "";
  let d = `M${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1y = Math.min(base, p1.y + (p2.y - p0.y) / 6);
    const c2y = Math.min(base, p2.y - (p3.y - p1.y) / 6);
    d += ` C${p1.x + (p2.x - p0.x) / 6} ${c1y} ${p2.x - (p3.x - p1.x) / 6} ${c2y} ${p2.x} ${p2.y}`;
  }
  return d;
}

const W = 340;
const H = 200;
const TOP = 26;
const BASE = H - 40;
const PAD = 22;
const MOVES = 8;

type ServicesPanelProps = {
  services: PeluqueriaServiceItem[];
  showSunday: boolean;
  reservations: PeluqueriaReservation[];
};

export function ServicesPanel({ services, showSunday, reservations }: ServicesPanelProps) {
  const [offset, setOffset] = useState(0);
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const groups = [...new Set(services.map((service) => service.group))];

  const now = new Date();
  const done = reservations.filter((reservation) => parseSlot(reservation) <= now).map((reservation) => ({ reservation, parsed: parseService(reservation.service, groups) }));
  const upcoming = reservations.length - done.length;

  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + offset * 7);
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index);
    const key = formatDateKey(date);
    const ofDay = done.filter((item) => item.reservation.date === key);
    return { date, key, count: ofDay.length, amount: ofDay.reduce((sum, item) => sum + item.parsed.amount, 0), items: ofDay };
  });
  const days = showSunday || week[6].count > 0 ? week : week.slice(0, 6);
  const weekItems = days.flatMap((day) => day.items);
  const weekAmount = weekItems.reduce((sum, item) => sum + item.parsed.amount, 0);
  const oldest = done.reduce((min, item) => (item.reservation.date < min ? item.reservation.date : min), formatDateKey(now));

  // Que se hizo en la semana: por tipo (Manos / Pies / Manos y pies) y por servicio.
  const kinds = groups.length === 2 ? [groups[0], groups[1], `${groups[0]} y ${groups[1].toLowerCase()}`] : groups;
  const kindCount = (kind: string) => weekItems.filter((item) => item.parsed.kind === kind).length;
  const noService = weekItems.filter((item) => item.parsed.kind === "Sin elegir").length;
  const serviceCounts = new Map<string, number>();
  for (const item of weekItems) for (const name of item.parsed.named) serviceCounts.set(name, (serviceCounts.get(name) ?? 0) + 1);
  const topServices = [...serviceCounts].sort((a, b) => b[1] - a[1]);
  const topMax = Math.max(1, ...topServices.map(([, count]) => count));

  const todayKey = formatDateKey(now);
  const selected = days.find((day) => day.key === pickedKey) ?? days.find((day) => day.key === todayKey) ?? [...days].reverse().find((day) => day.count > 0) ?? days[0];

  const max = Math.max(3, ...days.map((day) => day.count));
  const step = (W - PAD * 2) / Math.max(days.length - 1, 1);
  const points = days.map((day, index) => ({ x: PAD + index * step, y: BASE - (day.count / max) * (BASE - TOP) }));
  const line = smoothPath(points, BASE);
  const area = `${line} L${points[points.length - 1].x} ${BASE} L${points[0].x} ${BASE} Z`;

  const title = offset === 0 ? "Esta semana" : offset === -1 ? "Semana pasada" : "Semana";
  const range = `${shortDate(days[0].date)} al ${shortDate(days[days.length - 1].date)}`;
  const latest = [...reservations].sort((a, b) => b.id - a.id).slice(0, MOVES);

  return (
    <div className="demo-panel">
      <p className="demo-panel-note">
        {upcoming === 1 ? "1 turno por venir" : `${upcoming} turnos por venir`} · suman cuando pasa la hora
      </p>

      <div className="week-nav">
        <button type="button" aria-label="Semana anterior" disabled={formatDateKey(monday) <= oldest} onClick={() => setOffset(offset - 1)}>
          ‹
        </button>
        <div>
          <strong>{title}</strong>
          <span>{range}</span>
        </div>
        <button type="button" aria-label="Semana siguiente" disabled={offset >= 0} onClick={() => setOffset(offset + 1)}>
          ›
        </button>
      </div>

      <div className="demo-tiles">
        <div className="demo-tile demo-tile-main">
          <span>Ingresos de la semana</span>
          <strong>{money(weekAmount)}</strong>
          <small>{turnsText(weekItems.length)}</small>
        </div>
        {kinds.map((kind) => (
          <div key={kind} className="demo-tile">
            <span>{kind}</span>
            <strong>{kindCount(kind)}</strong>
            <small>{kindCount(kind) === 1 ? "vez" : "veces"}</small>
          </div>
        ))}
      </div>
      {noService > 0 ? <p className="demo-panel-note">{noService === 1 ? "1 turno sin servicio elegido" : `${noService} turnos sin servicio elegido`} (no suma plata)</p> : null}

      <section className="demo-card">
        <h2>Turnos por día</h2>
        <p className="demo-reading" aria-live="polite">
          {capital(dayName(selected.date))} {shortDate(selected.date)}: <strong>{turnsText(selected.count)}</strong>
          {selected.amount > 0 ? ` · ${money(selected.amount)}` : ""}
        </p>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Turnos por día: ${days.map((day) => `${dayName(day.date)} ${day.count}`).join(", ")}`}>
          <defs>
            <linearGradient id="services-wave" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.45" />
              <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <line className="demo-grid" x1={0} x2={W} y1={BASE} y2={BASE} />
          <path d={area} fill="url(#services-wave)" />
          <path d={line} fill="none" stroke="var(--color-accent)" strokeWidth={3} strokeLinecap="round" />
          {days.map((day, index) => {
            const point = points[index];
            const isSelected = day.key === selected.key;
            return (
              <g key={day.key}>
                {isSelected ? <line x1={point.x} x2={point.x} y1={TOP - 14} y2={BASE} stroke="var(--color-accent)" strokeOpacity={0.35} strokeDasharray="3 4" /> : null}
                <circle cx={point.x} cy={point.y} r={isSelected ? 6 : 4} fill={isSelected ? "var(--color-accent)" : "var(--color-surface)"} stroke="var(--color-accent)" strokeWidth={2.5} />
                {day.count > 0 ? (
                  <text className="demo-value" x={point.x} y={point.y - 11} textAnchor="middle">
                    {day.count}
                  </text>
                ) : null}
                <text className="demo-axis" x={point.x} y={BASE + 18} textAnchor="middle">
                  {capital(dayName(day.date)).slice(0, 3)}
                </text>
                <text className="demo-axis" x={point.x} y={BASE + 32} textAnchor="middle">
                  {shortDate(day.date)}
                </text>
                <rect x={point.x - step / 2} y={0} width={step} height={H} fill="transparent" onClick={() => setPickedKey(day.key)} onMouseEnter={() => setPickedKey(day.key)} />
              </g>
            );
          })}
        </svg>
      </section>

      <section className="demo-card">
        <h2>Lo que más se hizo</h2>
        {topServices.length === 0 ? <p className="demo-reading">Esta semana todavía no hay servicios hechos.</p> : null}
        <ul className="services-top">
          {topServices.map(([name, count]) => (
            <li key={name}>
              <span>{name}</span>
              <strong>{count}</strong>
              <i style={{ width: `${(count / topMax) * 100}%` }} />
            </li>
          ))}
        </ul>
      </section>

      <section className="demo-card">
        <h2>Últimos movimientos</h2>
        {latest.length === 0 ? <p className="demo-reading">Todavía no hay reservas. Cuando lleguen, aparecen acá.</p> : null}
        <ul className="demo-moves">
          {latest.map((reservation) => {
            const slot = parseSlot(reservation);
            const pending = slot > now;
            const parsed = parseService(reservation.service, groups);
            return (
              <li key={reservation.id}>
                <div>
                  <strong>
                    {capital(dayName(slot))} {shortDate(slot)} · {reservation.time}
                  </strong>
                  <span>
                    {reservation.clientName} · {parsed.items.length ? parsed.items.join(" + ") : "sin servicio elegido"}
                  </span>
                </div>
                <em className={pending ? "is-pending" : undefined}>{pending ? "Por venir" : parsed.amount > 0 ? `+${money(parsed.amount)}` : "—"}</em>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
