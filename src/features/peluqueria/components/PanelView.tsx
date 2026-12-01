import { useState, type ReactNode } from "react";
import { formatDateKey } from "../peluqueria.shared";
import { dayName, shortDate } from "./panelDates";

// Dibujo del panel de control SEMANAL (01/12/2026, pedido): lunes a sabado con
// una barra por barbero; el lunes siguiente arranca de cero y las semanas
// anteriores quedan con las flechas. Lo usan el panel real del dueño
// (RealPanel) y la demo (DemoPanel).
export type PanelBarber = { key: string; name: string };
export type PanelCut = { date: string; barberKey: string };
export type PanelMove = { key: string; title: string; detail: string; amount: string; pending?: boolean };

// Un color fijo por barbero (en orden), probado para daltonismo sobre el fondo.
const COLORS = ["#8b5cf6", "#ff3d9a", "#65a30d", "#0284c7", "#d97706", "#0d9488"];

// Medidas del grafico (unidades del SVG).
const W = 340;
const H = 210;
const TOP = 22;
const BOTTOM = 38;
const BASE = H - BOTTOM;

export function money(value: number) {
  return `$${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

export function cutsText(cuts: number) {
  return cuts === 1 ? "1 corte" : `${cuts} cortes`;
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// Barra con las puntas de arriba redondeadas, apoyada en la base.
function barPath(x: number, y: number, width: number) {
  const r = Math.min(4, width / 2, BASE - y);
  return `M${x} ${BASE} V${y + r} Q${x} ${y} ${x + r} ${y} H${x + width - r} Q${x + width} ${y} ${x + width} ${y + r} V${BASE} Z`;
}

type PanelViewProps = {
  note: ReactNode;
  barbers: PanelBarber[];
  cuts: PanelCut[];
  price: number;
  showSunday?: boolean;
  initialOffset?: number;
  moves: PanelMove[];
  emptyMoves?: string;
};

export function PanelView({ note, barbers, cuts, price, showSunday = false, initialOffset = 0, moves, emptyMoves }: PanelViewProps) {
  // 0 = esta semana, -1 = la pasada...
  const [offset, setOffset] = useState(initialOffset);
  const [pickedKey, setPickedKey] = useState<string | null>(null);

  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + offset * 7);
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index);
    const key = formatDateKey(date);
    const ofDay = cuts.filter((cut) => cut.date === key);
    return { date, key, total: ofDay.length, perBarber: barbers.map((barber) => ofDay.filter((cut) => cut.barberKey === barber.key).length) };
  });
  const days = showSunday || week[6].total > 0 ? week : week.slice(0, 6);
  const weekTotals = barbers.map((_, index) => days.reduce((sum, day) => sum + day.perBarber[index], 0));
  const weekCuts = days.reduce((sum, day) => sum + day.total, 0);
  const oldest = cuts.reduce((min, cut) => (cut.date < min ? cut.date : min), formatDateKey(now));

  // Sin elegir: hoy; en semanas pasadas, el ultimo dia con cortes.
  const todayKey = formatDateKey(now);
  const selected =
    days.find((day) => day.key === pickedKey) ??
    days.find((day) => day.key === todayKey) ??
    [...days].reverse().find((day) => day.total > 0) ??
    days[0];

  const max = Math.max(...days.flatMap((day) => day.perBarber), 4);
  const groupWidth = W / days.length;
  const barWidth = Math.min(20, (groupWidth - 10) / Math.max(barbers.length, 1) - 2);
  const groupBars = barbers.length * barWidth + (barbers.length - 1) * 2;
  const title = offset === 0 ? "Esta semana" : offset === -1 ? "Semana pasada" : "Semana";
  const range = `${shortDate(days[0].date)} al ${shortDate(days[days.length - 1].date)}`;
  const color = (index: number) => COLORS[index % COLORS.length];

  return (
    <div className="demo-panel">
      <div className="demo-panel-note">{note}</div>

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
        <div className="demo-tile demo-tile-main week-total">
          <span>Total de la semana</span>
          <strong>{money(weekCuts * price)}</strong>
          <small>{cutsText(weekCuts)}</small>
        </div>
        {barbers.map((barber, index) => (
          <div key={barber.key} className="demo-tile">
            <span className="week-barber">
              <i style={{ background: color(index) }} />
              {barber.name}
            </span>
            <strong>{cutsText(weekTotals[index])}</strong>
            <small>{money(weekTotals[index] * price)}</small>
          </div>
        ))}
      </div>

      <section className="demo-card">
        <h2>Cortes por día</h2>
        <p className="demo-reading week-reading" aria-live="polite">
          {capital(dayName(selected.date))} {shortDate(selected.date)}: <strong>{cutsText(selected.total)}</strong> · {money(selected.total * price)}
          <br />
          {barbers.map((barber, index) => `${barber.name} ${selected.perBarber[index]}`).join(" · ")}
        </p>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Cortes por día: ${days.map((day) => `${dayName(day.date)} ${barbers.map((barber, index) => `${barber.name} ${day.perBarber[index]}`).join(", ")}`).join("; ")}`}
        >
          {days.map((day, dayIndex) => {
            const left = dayIndex * groupWidth;
            const start = left + (groupWidth - groupBars) / 2;
            return (
              <g key={day.key}>
                {day.key === selected.key ? <rect className="week-selected" x={left + 1} y={2} width={groupWidth - 2} height={H - 4} rx={10} /> : null}
                {day.perBarber.map((count, index) => {
                  if (count === 0) return null;
                  const x = start + index * (barWidth + 2);
                  const y = BASE - (count / max) * (BASE - TOP);
                  return (
                    <g key={barbers[index].key}>
                      <path d={barPath(x, y, barWidth)} fill={color(index)} />
                      <text className="demo-value" x={x + barWidth / 2} y={y - 5} textAnchor="middle">
                        {count}
                      </text>
                    </g>
                  );
                })}
                <text className="demo-axis" x={left + groupWidth / 2} y={BASE + 16} textAnchor="middle">
                  {capital(dayName(day.date)).slice(0, 3)}
                </text>
                <text className="demo-axis" x={left + groupWidth / 2} y={BASE + 30} textAnchor="middle">
                  {shortDate(day.date)}
                </text>
                {/* Zona de toque: toda la columna del dia. */}
                <rect x={left} y={0} width={groupWidth} height={H} fill="transparent" onClick={() => setPickedKey(day.key)} onMouseEnter={() => setPickedKey(day.key)} />
              </g>
            );
          })}
          <line className="demo-grid" x1={0} x2={W} y1={BASE} y2={BASE} />
        </svg>
      </section>

      <section className="demo-card">
        <h2>Últimos movimientos</h2>
        {moves.length === 0 ? <p className="demo-reading">{emptyMoves}</p> : null}
        <ul className="demo-moves">
          {moves.map((move) => (
            <li key={move.key}>
              <div>
                <strong>{move.title}</strong>
                <span>{move.detail}</span>
              </div>
              <em className={move.pending ? "is-pending" : undefined}>{move.amount}</em>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
