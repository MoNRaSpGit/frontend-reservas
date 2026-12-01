import { money, PanelView } from "./PanelView";
import { dayName, shortDate } from "./panelDates";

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

export function DemoPanel() {
  const now = new Date();
  const thisMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const dayFromMonday = (offset: number) => new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() + offset);

  const weeks = WEEKLY_CUTS.map((cuts, index) => ({
    cuts,
    total: cuts * CUT_PRICE,
    label: shortDate(dayFromMonday((index - WEEKLY_CUTS.length) * 7))
  }));
  const lastWeek = weeks[weeks.length - 1];
  const lastFourCuts = weeks.slice(-4).reduce((sum, week) => sum + week.cuts, 0);

  return (
    <PanelView
      note={<>Datos de ejemplo · cada corte {money(CUT_PRICE)}</>}
      tiles={[
        { label: "Semana pasada", total: lastWeek.total, cuts: lastWeek.cuts },
        { label: "Últimas 4 semanas", total: lastFourCuts * CUT_PRICE, cuts: lastFourCuts }
      ]}
      weeks={weeks}
      moves={MOVEMENTS.map(([offset, time, client, barber]) => {
        const date = dayFromMonday(offset - 7);
        return {
          key: `${offset}-${time}`,
          title: `Reserva del ${dayName(date)} ${shortDate(date)}`,
          detail: `${time} · ${client} con ${barber}`,
          amount: `+${money(CUT_PRICE)}`
        };
      })}
    />
  );
}
