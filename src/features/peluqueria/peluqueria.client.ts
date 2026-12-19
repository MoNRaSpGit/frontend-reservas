import { API_BASE_URL } from "../../shared/config/api";
import type { PeluqueriaAdminSettings, PeluqueriaBusySlot, PeluqueriaOwner, PeluqueriaReservation, PeluqueriaSalon, PeluqueriaSchedule, PeluqueriaServiceItem } from "./peluqueria.types";

export class PeluqueriaSlotTakenError extends Error {}
// El turno ya no existe (lo cancelo el local) -- 04/12/2026.
export class PeluqueriaTurnGoneError extends Error {}
export class PeluqueriaSalonNotFoundError extends Error {}
export class PeluqueriaUnauthorizedError extends Error {}

function buildUrl(path: string) {
  return `${API_BASE_URL}/api/v1/peluqueria${path}`;
}

async function readJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  return text ? (JSON.parse(text) as T) : (undefined as T);
}

async function readMessage(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { message?: string | string[] };
    return (Array.isArray(data.message) ? data.message[0] : data.message) || fallback;
  } catch {
    return fallback;
  }
}

function authHeaders(token: string): HeadersInit {
  return { Authorization: `Bearer ${token}` };
}

export async function fetchSalon(slug: string): Promise<PeluqueriaSalon> {
  const response = await fetch(buildUrl(`/salons/${encodeURIComponent(slug)}`));
  if (response.status === 404) throw new PeluqueriaSalonNotFoundError("Peluquería no encontrada");
  if (!response.ok) throw new Error("No se pudo cargar el local.");
  return readJson<PeluqueriaSalon>(response);
}

// Boton unico (03/12/2026): abre o cierra el turno activable para todos los dias.
export async function setOptionalOpen(token: string, open: boolean): Promise<void> {
  const response = await fetch(buildUrl("/admin/optional-open"), {
    method: "PUT",
    headers: { ...authHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify({ open })
  });
  if (response.status === 401) throw new PeluqueriaUnauthorizedError("Sesión vencida");
  if (!response.ok) throw new Error(await readMessage(response, "No se pudo guardar."));
}

// Visita al link de reservar, para Movimientos (03/12/2026). Si falla, nada.
export function recordVisit(slug: string) {
  void fetch(buildUrl(`/salons/${encodeURIComponent(slug)}/visit`), { method: "POST", keepalive: true }).catch(() => undefined);
}

// La clienta abrio la pestaña Precios (04/12/2026, para Movimientos). Si falla, nada.
export function recordPricesView(slug: string) {
  void fetch(buildUrl(`/salons/${encodeURIComponent(slug)}/prices-view`), { method: "POST", keepalive: true }).catch(() => undefined);
}

// La clienta abrio "Ver más fechas" (04/12/2026, para Movimientos).
export function recordCalendarView(slug: string) {
  void fetch(buildUrl(`/salons/${encodeURIComponent(slug)}/calendar-view`), { method: "POST", keepalive: true }).catch(() => undefined);
}

export async function fetchBusySlots(slug: string, barberId: number, from: string, to: string): Promise<PeluqueriaBusySlot[]> {
  const response = await fetch(buildUrl(`/salons/${encodeURIComponent(slug)}/busy-slots?barberId=${barberId}&from=${from}&to=${to}`));
  if (!response.ok) throw new Error("No se pudieron cargar los horarios ocupados.");
  return readJson<PeluqueriaBusySlot[]>(response);
}

export async function createReservation(
  slug: string,
  input: { barberId: number; date: string; time: string; clientName: string; clientPhone: string; serviceIds?: string[]; serviceGroups?: string[] }
): Promise<{ id: number; cancelToken?: string }> {
  const response = await fetch(buildUrl(`/salons/${encodeURIComponent(slug)}/reservations`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input)
  });

  if (response.status === 409) {
    throw new PeluqueriaSlotTakenError("Ese horario ya fue reservado. Elegí otro.");
  }
  if (!response.ok) {
    throw new Error(await readMessage(response, "No se pudo guardar la reserva. Probá de nuevo."));
  }
  return readJson<{ id: number; cancelToken?: string }>(response);
}

// La clienta cancela SU turno con la llave que le dio el servidor al reservar (04/12/2026).
export async function cancelClientReservation(slug: string, id: number, token: string): Promise<void> {
  const response = await fetch(buildUrl(`/salons/${encodeURIComponent(slug)}/reservations/${id}/cancel`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token })
  });
  if (response.status === 404) throw new PeluqueriaTurnGoneError("Ese turno ya no existe.");
  if (!response.ok) throw new Error(await readMessage(response, "No se pudo cancelar. Probá de nuevo."));
}

// Solo la demo: reservas sin iniciar sesion, para mostrar como llegan.
export async function fetchDemoReservations(): Promise<PeluqueriaReservation[]> {
  const response = await fetch(buildUrl("/demo/reservations"), { cache: "no-cache" });
  if (!response.ok) throw new Error("No se pudieron cargar las reservas.");
  return readJson<PeluqueriaReservation[]>(response);
}

// Solo la demo (03/12/2026): borra todas sus reservas para mostrarla limpia.
export async function resetDemoReservations(): Promise<void> {
  const response = await fetch(buildUrl("/demo/reservations"), { method: "DELETE" });
  if (!response.ok) throw new Error("No se pudieron borrar las reservas.");
}

export async function loginOwner(username: string, password: string): Promise<{ user: PeluqueriaOwner; token: string }> {
  const response = await fetch(buildUrl("/auth/login"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  });
  if (!response.ok) {
    throw new Error(await readMessage(response, "No se pudo iniciar sesión."));
  }
  return readJson<{ user: PeluqueriaOwner; token: string }>(response);
}

export async function logoutOwner(token: string): Promise<void> {
  await fetch(buildUrl("/auth/logout"), { method: "POST", headers: authHeaders(token) }).catch(() => undefined);
}

// Cancelaciones de clientas (04/12/2026): vienen en el mismo refresco.
export type ClientCancellation = { id: number; detail: string; at: string };

export async function fetchAdminReservations(token: string): Promise<{ reservations: PeluqueriaReservation[]; cancellations: ClientCancellation[] }> {
  const response = await fetch(buildUrl("/admin/reservations?withCancels=1"), { headers: authHeaders(token) });
  if (response.status === 401) throw new PeluqueriaUnauthorizedError("Sesión vencida");
  if (!response.ok) throw new Error("No se pudieron cargar las reservas.");
  const data = await readJson<PeluqueriaReservation[] | { reservations: PeluqueriaReservation[]; cancellations: ClientCancellation[] }>(response);
  return Array.isArray(data) ? { reservations: data, cancellations: [] } : data;
}

// El dueño carga un turno (cliente que pidio por WhatsApp o cayo al local).
// token null = la DEMO (03/12/2026): va por /demo/reservations, sin login.
export async function createOwnerReservation(
  token: string | null,
  input: { barberId: number; date: string; time: string; clientName: string; clientPhone?: string; serviceId?: string }
): Promise<{ id: number }> {
  const response = await fetch(buildUrl(token ? "/admin/reservations" : "/demo/reservations"), {
    method: "POST",
    headers: { ...(token ? authHeaders(token) : {}), "Content-Type": "application/json" },
    body: JSON.stringify(input)
  });
  if (response.status === 401) throw new PeluqueriaUnauthorizedError("Sesión vencida");
  if (response.status === 409) throw new PeluqueriaSlotTakenError("Ese horario ya está ocupado. Elegí otro.");
  if (!response.ok) throw new Error(await readMessage(response, "No se pudo agendar. Probá de nuevo."));
  return readJson<{ id: number }>(response);
}

// token null = la DEMO (03/12/2026), sin login.
export async function cancelOwnerReservation(token: string | null, id: number): Promise<void> {
  const response = await fetch(buildUrl(`/${token ? "admin" : "demo"}/reservations/${id}`), { method: "DELETE", headers: token ? authHeaders(token) : {} });
  if (response.status === 401) throw new PeluqueriaUnauthorizedError("Sesión vencida");
  // 404 = ya estaba cancelado (desde otro celular): da lo mismo.
  if (!response.ok && response.status !== 404) throw new Error(await readMessage(response, "No se pudo cancelar. Probá de nuevo."));
}

// Cuenta (para Logic Lab) los toques del dueño sobre su link. Si falla, no se
// avisa nada: no puede trabar el copiar. keepalive: sale igual aunque al toque
// se abra WhatsApp.
export function recordOwnerEvent(token: string, event: "copy_link" | "share_whatsapp") {
  void fetch(buildUrl("/admin/events"), {
    method: "POST",
    headers: { ...authHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify({ event }),
    keepalive: true
  }).catch(() => undefined);
}

async function adminRequest(token: string, path: string, method: string, body?: unknown, fallback = "No se pudo guardar."): Promise<PeluqueriaAdminSettings> {
  const response = await fetch(buildUrl(path), {
    method,
    headers: { ...authHeaders(token), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (response.status === 401) throw new PeluqueriaUnauthorizedError("Sesión vencida");
  if (!response.ok) throw new Error(await readMessage(response, fallback));
  return readJson<PeluqueriaAdminSettings>(response);
}

export function fetchAdminSettings(token: string) {
  return adminRequest(token, "/admin/settings", "GET", undefined, "No se pudo cargar la configuración.");
}

export function saveSchedule(token: string, schedule: PeluqueriaSchedule) {
  return adminRequest(token, "/admin/schedule", "PUT", schedule, "No se pudo guardar el horario.");
}

// Dias que el local no trabaja (19/12/2026): marcar o desmarcar una fecha.
export async function setClosedDay(token: string, date: string, closed: boolean): Promise<{ closedDates: string[]; reservationsThatDay: number }> {
  const response = await fetch(buildUrl("/admin/closed-days"), {
    method: "PUT",
    headers: { ...authHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify({ date, closed })
  });
  if (response.status === 401) throw new PeluqueriaUnauthorizedError("Sesión vencida");
  if (!response.ok) throw new Error(await readMessage(response, "No se pudo guardar el día."));
  return readJson<{ closedDates: string[]; reservationsThatDay: number }>(response);
}

// Activaciones (19/12/2026): se manda solo lo que cambia.
export function saveActivations(token: string, changes: { extraWorkersEnabled?: boolean; galleryEnabled?: boolean; policyEnabled?: boolean; policyText?: string; showPrices?: boolean }) {
  return adminRequest(token, "/admin/activations", "PUT", changes, "No se pudo guardar.");
}

export function saveServices(token: string, services: PeluqueriaServiceItem[]) {
  return adminRequest(token, "/admin/services", "PUT", { services }, "No se pudo guardar la lista de precios.");
}

export function addBarber(token: string, name: string) {
  return adminRequest(token, "/admin/barbers", "POST", { name: name.trim() }, "No se pudo agregar el peluquero.");
}

export function saveTheme(token: string, theme: string) {
  return adminRequest(token, "/admin/theme", "PUT", { theme }, "No se pudo guardar el estilo.");
}

export function updateBarber(token: string, id: number, changes: { name?: string; active?: boolean }) {
  return adminRequest(token, `/admin/barbers/${id}`, "PATCH", changes, "No se pudo guardar el cambio.");
}

// "Mis trabajos" (18/12/2026): la foto ya viene achicada (data URI JPEG).
export function addGalleryPhoto(token: string, dataUri: string) {
  return adminRequest(token, "/admin/gallery", "POST", { dataUri }, "No se pudo subir la foto.");
}

export function deleteGalleryPhoto(token: string, photoId: string) {
  return adminRequest(token, `/admin/gallery/${encodeURIComponent(photoId)}`, "DELETE", undefined, "No se pudo borrar la foto.");
}
