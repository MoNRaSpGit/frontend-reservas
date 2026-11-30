import { useState } from "react";

// Panel de control de la DEMO (30/11/2026, pedido): TODOS los numeros son
// inventados para mostrar como se veria con un tiempo de uso. No sale nada de
// la base. Las fechas se calculan hacia atras desde hoy.
const CUT_PRICE = 350;
// Cortes de cada una de las ultimas 6 semanas (la ultima, la semana pasada).
const WEEKLY_CUTS = [7, 9, 10, 12, 14, 16];
// Movimientos de ejemplo de la semana pasada: [dias despues del lunes, hora, cliente, barbero].
const MOVEMENTS: [number, string, string, string][] = [
  [5, "17:00", "Lucas", "Brian"],
  [5, "11:00", "Martín", "Juan"],
  [4, "18:00", "Santiago", "María"],
  [3, "15:00", "Nicolás", "Brian"],
  [1, "10:00", "Federico", "Juan"],
  [0, "16:00", "Agustín", "María"]
];
const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

// Medidas del grafico (unidades del SVG).
const W = 340;
const H = 200;
const LEFT = 20;
const RIGHT = 20;
const TOP = 30;
const BOTTOM = 26;

function money(value: number) {
  return `$${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

function shortDate(date: Date) {
  return `${date.getDate()}/${date.getMonth() + 1}`;
}

export function DemoPanel() {
  const now = new Date();
  const thisMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const dayFromMonday = (offset: number) => new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() + offset);

  const weeks = WEEKLY_CUTS.map((cuts, index) => ({
    cuts,
    total: cuts * CUT_PRICE,
    label: shortDate(dayFromMonday((index - WEEKLY_CUTS.length) * 7))
  }));
  const [selected, setSelected] = useState(weeks.length - 1);

  const lastWeek = weeks[weeks.length - 1];
  const lastFourCuts = weeks.slice(-4).reduce((sum, week) => sum + week.cuts, 0);
  const max = Math.max(...weeks.map((week) => week.total));
  const x = (index: number) => LEFT + (index * (W - LEFT - RIGHT)) / (weeks.length - 1);
  const y = (value: number) => H - BOTTOM - (value / max) * (H - TOP - BOTTOM);
  const line = weeks.map((week, index) => `${index === 0 ? "M" : "L"}${x(index)} ${y(week.total)}`).join(" ");
  const point = weeks[selected];

  return (
    <div className="demo-panel">
      <p className="demo-panel-note">Datos de ejemplo · cada corte {money(CUT_PRICE)}</p>

      <div className="demo-tiles">
        <div className="demo-tile demo-tile-main">
          <span>Semana pasada</span>
          <strong>{money(lastWeek.total)}</strong>
          <small>{lastWeek.cuts} cortes</small>
        </div>
        <div className="demo-tile">
          <span>Últimas 4 semanas</span>
          <strong>{money(lastFourCuts * CUT_PRICE)}</strong>
          <small>{lastFourCuts} cortes</small>
        </div>
      </div>

      <section className="demo-card">
        <h2>Ingresos por semana</h2>
        <p className="demo-reading" aria-live="polite">
          Semana del {point.label}: <strong>{money(point.total)}</strong> · {point.cuts} cortes
        </p>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Ingresos por semana, de ${money(weeks[0].total)} a ${money(lastWeek.total)}, en ascenso`}>
          {[0, 0.5, 1].map((step) => (
            <line key={step} className="demo-grid" x1={LEFT - 8} x2={W - RIGHT + 8} y1={y(max * step)} y2={y(max * step)} />
          ))}
          <path className="demo-area" d={`${line} L${x(weeks.length - 1)} ${y(0)} L${x(0)} ${y(0)} Z`} />
          <path className="demo-line" d={line} />
          <line className="demo-cursor" x1={x(selected)} x2={x(selected)} y1={y(point.total)} y2={y(0)} />
          {weeks.map((week, index) => (
            <g key={week.label}>
              <circle className="demo-dot" cx={x(index)} cy={y(week.total)} r={index === selected ? 6.5 : 4.5} />
              <text className="demo-axis" x={x(index)} y={H - 8} textAnchor="middle">
                {week.label}
              </text>
              {/* Zona de toque ancha: alcanza con tocar cerca del punto. */}
              <rect
                x={x(index) - 28}
                y={0}
                width={56}
                height={H}
                fill="transparent"
                onClick={() => setSelected(index)}
                onMouseEnter={() => setSelected(index)}
              />
            </g>
          ))}
          <text className="demo-value" x={x(weeks.length - 1) + 12} y={y(max) - 14} textAnchor="end">
            {money(lastWeek.total)}
          </text>
        </svg>
      </section>

      <section className="demo-card">
        <h2>Últimos movimientos</h2>
        <ul className="demo-moves">
          {MOVEMENTS.map(([offset, time, client, barber]) => {
            const date = dayFromMonday(offset - 7);
            return (
              <li key={`${offset}-${time}`}>
                <div>
                  <strong>
                    Reserva del {WEEKDAYS[date.getDay()].toLowerCase()} {shortDate(date)}
                  </strong>
                  <span>
                    {time} · {client} con {barber}
                  </span>
                </div>
                <em>+{money(CUT_PRICE)}</em>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
