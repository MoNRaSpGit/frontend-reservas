import { useState, type ReactNode } from "react";

// Dibujo del panel de control (cifras, grafica de ingresos por semana y
// movimientos). Lo usan el panel real del dueño (RealPanel) y la demo
// (DemoPanel): aca no se calcula nada, solo se muestra.
export type PanelTile = { label: string; total: number; cuts: number };
export type PanelWeek = { label: string; total: number; cuts: number };
export type PanelMove = { key: string; title: string; detail: string; amount: string; pending?: boolean };

// Medidas del grafico (unidades del SVG).
const W = 340;
const H = 200;
const LEFT = 20;
const RIGHT = 20;
const TOP = 30;
const BOTTOM = 26;

export function money(value: number) {
  return `$${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

export function cutsText(cuts: number) {
  return cuts === 1 ? "1 corte" : `${cuts} cortes`;
}

export function PanelView({ note, tiles, weeks, moves, emptyMoves }: { note: ReactNode; tiles: PanelTile[]; weeks: PanelWeek[]; moves: PanelMove[]; emptyMoves?: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  const selected = picked ?? weeks.length - 1;

  const max = Math.max(...weeks.map((week) => week.total), 1);
  const x = (index: number) => LEFT + (index * (W - LEFT - RIGHT)) / (weeks.length - 1);
  const y = (value: number) => H - BOTTOM - (value / max) * (H - TOP - BOTTOM);
  const line = weeks.map((week, index) => `${index === 0 ? "M" : "L"}${x(index)} ${y(week.total)}`).join(" ");
  const point = weeks[selected];
  const last = weeks[weeks.length - 1];

  return (
    <div className="demo-panel">
      <div className="demo-panel-note">{note}</div>

      <div className="demo-tiles">
        {tiles.map((tile, index) => (
          <div key={tile.label} className={index === 0 ? "demo-tile demo-tile-main" : "demo-tile"}>
            <span>{tile.label}</span>
            <strong>{money(tile.total)}</strong>
            <small>{cutsText(tile.cuts)}</small>
          </div>
        ))}
      </div>

      <section className="demo-card">
        <h2>Ingresos por semana</h2>
        <p className="demo-reading" aria-live="polite">
          Semana del {point.label}: <strong>{money(point.total)}</strong> · {cutsText(point.cuts)}
        </p>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Ingresos por semana: ${weeks.map((week) => `${week.label} ${money(week.total)}`).join(", ")}`}>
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
              <rect x={x(index) - 28} y={0} width={56} height={H} fill="transparent" onClick={() => setPicked(index)} onMouseEnter={() => setPicked(index)} />
            </g>
          ))}
          <text className="demo-value" x={x(weeks.length - 1) + 12} y={y(last.total) - 14} textAnchor="end">
            {money(last.total)}
          </text>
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
