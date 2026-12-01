import { formatDateKey } from "../peluqueria.shared";
import { money, PanelView, type PanelCut } from "./PanelView";
import { dayName, shortDate } from "./panelDates";

// Panel de control de la DEMO (30/11/2026, pedido): TODOS los numeros son
// inventados para mostrar como se veria con un tiempo de uso. No sale nada de
// la base. Las fechas se calculan hacia atras desde hoy y abre en la semana
// pasada, que esta completa.
const CUT_PRICE = 350;
const BARBERS = ["Brian", "María", "Juan"];
// Cortes por barbero de lunes a sabado, de la semana mas vieja a la pasada.
const WEEKS: number[][][] = [
  [[2, 1, 1], [1, 2, 1], [2, 2, 1], [3, 1, 2], [4, 3, 2], [5, 4, 3]],
  [[2, 2, 1], [3, 1, 2], [2, 3, 1], [3, 3, 2], [5, 4, 3], [6, 5, 3]],
  [[3, 2, 2], [2, 3, 2], [4, 2, 2], [4, 3, 3], [6, 5, 4], [7, 6, 4]],
  [[3, 3, 2], [4, 3, 2], [5, 3, 3], [5, 4, 3], [7, 6, 4], [8, 6, 5]]
];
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

  const cuts: PanelCut[] = WEEKS.flatMap((week, weekIndex) =>
    week.flatMap((day, dayIndex) => {
      const date = formatDateKey(dayFromMonday((weekIndex - WEEKS.length) * 7 + dayIndex));
      return day.flatMap((count, barber) => Array.from({ length: count }, () => ({ date, barberKey: BARBERS[barber] })));
    })
  );

  return (
    <PanelView
      note={<>Datos de ejemplo · cada corte {money(CUT_PRICE)}</>}
      barbers={BARBERS.map((name) => ({ key: name, name }))}
      cuts={cuts}
      price={CUT_PRICE}
      initialOffset={-1}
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
