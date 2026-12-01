const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

export function dayName(date: Date) {
  return WEEKDAYS[date.getDay()];
}

export function shortDate(date: Date) {
  return `${date.getDate()}/${date.getMonth() + 1}`;
}
