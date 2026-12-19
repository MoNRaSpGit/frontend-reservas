// Horario semanal de una peluqueria. days: clave = dia de la semana
// (0 = domingo ... 6 = sabado); un dia sin clave esta cerrado y puede tener
// varios tramos (turno cortado). Lo edita el dueño (proximamente).
export type PeluqueriaSchedule = {
  slotMinutes: number;
  days: Record<string, Array<[string, string]>>;
  // Turnos que la dueña abre o cierra cada dia (03/12/2026, Lalita).
  optionalTimes?: string[];
  // Boton unico: true = abiertos todos los dias. Por defecto cerrados.
  optionalOpen?: boolean;
  // Hasta cuantos dias corridos (contando hoy) se puede reservar.
  maxDays?: number;
  // Dias puntuales que el local no trabaja (19/12/2026, "YYYY-MM-DD"). Los manda el servidor en el
  // horario publico; ese dia no se ofrece ningun turno.
  closedDates?: string[];
};

export type PeluqueriaBarber = { id: number; name: string };

// Servicio que la clienta elige al reservar (03/12/2026). Sin servicios, no se pide.
export type PeluqueriaServiceItem = { id: string; group: string; name: string; price: number | null };

export type PeluqueriaSalon = {
  slug: string;
  name: string;
  logoUrl: string | null;
  barbers: PeluqueriaBarber[];
  schedule: PeluqueriaSchedule;
  services?: PeluqueriaServiceItem[];
  // Estilo de colores que eligio el dueño (03/12/2026).
  theme?: string;
  // "Mis trabajos" y cartel de condiciones (18/12/2026).
  galleryEnabled?: boolean;
  gallery?: string[];
  policy?: string | null;
};

export type PeluqueriaReservation = {
  id: number;
  barberId: number | null;
  peluquero: string;
  date: string;
  time: string;
  clientName: string;
  clientPhone: string;
  clientVisits: number;
  service?: string | null;
  createdAt: string;
};

export type PeluqueriaBusySlot = {
  date: string;
  time: string;
};

export type PeluqueriaOwner = {
  id: number;
  username: string;
  salonId: number;
  salonSlug: string;
  salonName: string;
};

export type PeluqueriaAdminSettings = {
  schedule: PeluqueriaSchedule;
  // Dias que el local no trabaja, de hoy en adelante (19/12/2026).
  closedDates?: string[];
  // Activaciones (19/12/2026): cartel de condiciones, precios visibles y lista de precios completa.
  policyEnabled?: boolean;
  // Sumar trabajadores: activacion con costo (19/12/2026).
  extraWorkersEnabled?: boolean;
  policyText?: string;
  showPrices?: boolean;
  services?: PeluqueriaServiceItem[];
  barbers: Array<{ id: number; name: string; active: boolean }>;
  theme?: string;
  galleryEnabled?: boolean;
  gallery: Array<{ id: string; url: string }>;
};
