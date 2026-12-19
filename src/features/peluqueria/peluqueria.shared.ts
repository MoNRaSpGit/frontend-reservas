import type { PeluqueriaSchedule } from "./peluqueria.types";

// Cuantos dias hacia adelante se puede reservar (igual en el backend).
export const DAYS_AHEAD = 14;
// Dias corridos de la tira cuando el local tiene plazo propio (maxDays).
export const STRIP_DAYS = 7;

export const WEEKDAY_LABELS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
export const MONTH_LABELS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre"
];

// En una barberia se dice "barbero"; se decide por el nombre del local.
export function workerWord(salonName: string): "barbero" | "peluquero" | "manicurista" {
  if (/nail|manicur|uña/i.test(salonName)) return "manicurista";
  return /barber/i.test(salonName) ? "barbero" : "peluquero";
}

export function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function toTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

// Horarios de turno de un dia de la semana segun el horario de la peluqueria
// (varios tramos = turno cortado, ej. 9 a 14 y 16 a 22).
export function buildSlotsForWeekday(schedule: PeluqueriaSchedule, weekday: number): string[] {
  const slots: string[] = [];
  for (const [start, end] of schedule.days[String(weekday)] ?? []) {
    for (let minute = toMinutes(start); minute + schedule.slotMinutes <= toMinutes(end); minute += schedule.slotMinutes) {
      slots.push(toTime(minute));
    }
  }
  return slots;
}

export type SalonDay = {
  dateKey: string;
  weekday: number;
  weekdayLabel: string;
  dayNumber: number;
  monthLabel: string;
};

// Turnos de una FECHA (19/12/2026): los del dia de la semana, salvo que el local haya marcado esa
// fecha como dia que no trabaja (schedule.closedDates) -> ninguno.
export function slotsForDate(schedule: PeluqueriaSchedule, dateKey: string): string[] {
  if (schedule.closedDates?.includes(dateKey)) return [];
  const [year, month, day] = dateKey.split("-").map(Number);
  return buildSlotsForWeekday(schedule, new Date(year, month - 1, day).getDay());
}

// Arma los proximos DAYS_AHEAD dias abiertos a partir de hoy (los dias sin
// tramos en el horario no se ofrecen).
export function buildUpcomingSalonDays(schedule: PeluqueriaSchedule, from: Date = new Date()): SalonDay[] {
  const days: SalonDay[] = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const openDays = Object.keys(schedule.days).length;
  if (openDays === 0) return days;

  // maxDays (03/12/2026, Lalita): solo una semana corrida contando hoy.
  // 04/12/2026: con maxDays > 7 la tira igual muestra solo la primera semana;
  // las demas fechas se eligen en el calendario ("Ver más fechas").
  const limit = Math.min(schedule.maxDays ?? 60, schedule.maxDays ? STRIP_DAYS : 60);
  for (let guard = 0; days.length < DAYS_AHEAD && guard < Math.min(60, limit); guard++) {
    if (slotsForDate(schedule, formatDateKey(cursor)).length > 0) {
      days.push({
        dateKey: formatDateKey(cursor),
        weekday: cursor.getDay(),
        weekdayLabel: WEEKDAY_LABELS[cursor.getDay()],
        dayNumber: cursor.getDate(),
        monthLabel: MONTH_LABELS[cursor.getMonth()]
      });
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return days;
}

// Un dia cualquiera (ej. elegido en el calendario) con el mismo formato que la tira.
export function salonDayFromKey(dateKey: string): SalonDay {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return { dateKey, weekday: date.getDay(), weekdayLabel: WEEKDAY_LABELS[date.getDay()], dayNumber: day, monthLabel: MONTH_LABELS[date.getMonth()] };
}

export function addDaysKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return formatDateKey(new Date(year, month - 1, day + days));
}

// Un turno de hoy que ya paso no se puede reservar.
export function isSlotInThePast(dateKey: string, time: string, now: Date = new Date()): boolean {
  const [year, month, day] = dateKey.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const slotDate = new Date(year, month - 1, day, hour, minute);
  return slotDate.getTime() <= now.getTime();
}
