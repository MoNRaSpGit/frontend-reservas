import type { PeluqueriaOwner } from "./peluqueria.types";

// Todo lo que se guarda en el celular, en un solo lugar. Cada lectura/escritura
// va con try/catch: sin almacenamiento (modo privado) la app sigue andando.

// --- Sesion del dueño (token de su login) ---
const OWNER_KEY = "peluqueria.owner";
export type OwnerSession = { token: string; user: PeluqueriaOwner };

export function loadOwnerSession(): OwnerSession | null {
  try {
    const raw = window.localStorage.getItem(OWNER_KEY);
    return raw ? (JSON.parse(raw) as OwnerSession) : null;
  } catch {
    return null;
  }
}

export function saveOwnerSession(session: OwnerSession) {
  try {
    window.localStorage.setItem(OWNER_KEY, JSON.stringify(session));
  } catch {
    // sin almacenamiento
  }
}

export function clearOwnerSession() {
  try {
    window.localStorage.removeItem(OWNER_KEY);
  } catch {
    // sin almacenamiento
  }
}

// --- Usuario del dueño recordado para el proximo ingreso ---
// Solo el nombre de usuario: la contraseña NUNCA se guarda.
const USERNAME_KEY = "peluqueria.username";

export function loadRememberedUsername(): string {
  try {
    return window.localStorage.getItem(USERNAME_KEY) ?? "";
  } catch {
    return "";
  }
}

// "" = olvidarlo.
export function saveRememberedUsername(username: string) {
  try {
    if (username) window.localStorage.setItem(USERNAME_KEY, username);
    else window.localStorage.removeItem(USERNAME_KEY);
  } catch {
    // sin almacenamiento
  }
}

// --- Precio del corte (para el panel de control del dueño) ---
const DEFAULT_CUT_PRICE = 350;

export function loadCutPrice(salonSlug: string): number {
  try {
    return Number(window.localStorage.getItem(`peluqueria.cutPrice.${salonSlug}`)) || DEFAULT_CUT_PRICE;
  } catch {
    return DEFAULT_CUT_PRICE;
  }
}

export function saveCutPrice(salonSlug: string, price: number) {
  try {
    window.localStorage.setItem(`peluqueria.cutPrice.${salonSlug}`, String(price));
  } catch {
    // sin almacenamiento
  }
}

// --- Cliente recordado en ESTE celular (nombre + celular, sin contraseña) ---
// Solo se usa para rellenar el formulario y preguntar "¿sos vos?": nunca para
// mostrar datos de nadie. Cada persona recuerda unicamente lo suyo.
const CLIENT_KEY = "peluqueria.client";
export type RememberedClient = { name: string; phone: string };

export function loadRememberedClient(): RememberedClient | null {
  try {
    const raw = window.localStorage.getItem(CLIENT_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<RememberedClient>;
    return data.name && data.phone ? { name: data.name, phone: data.phone } : null;
  } catch {
    return null;
  }
}

export function saveRememberedClient(client: RememberedClient) {
  try {
    window.localStorage.setItem(CLIENT_KEY, JSON.stringify(client));
  } catch {
    // sin almacenamiento
  }
}

export function clearRememberedClient() {
  try {
    window.localStorage.removeItem(CLIENT_KEY);
  } catch {
    // sin almacenamiento
  }
}

// --- Reservas nuevas ya vistas por el dueño (por peluqueria) ---
// Reservas que el dueño ya vio ABRIENDO su dia (04/12/2026): hasta que no
// abre el dia, la reserva sigue como aviso (puntito + campanita).
export function readSeenIds(salonSlug: string): number[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(`peluqueria.seenIds.${salonSlug}`) ?? "[]");
    return Array.isArray(list) ? list.map(Number).filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function saveSeenIds(salonSlug: string, ids: number[]) {
  try {
    window.localStorage.setItem(`peluqueria.seenIds.${salonSlug}`, JSON.stringify(ids.slice(-500)));
  } catch {
    // nada
  }
}

// Ultima cancelacion de clienta que vio el dueño (04/12/2026).
export function readLastSeenCancel(salonSlug: string): number {
  try {
    return Number(window.localStorage.getItem(`peluqueria.lastSeenCancel.${salonSlug}`) ?? 0) || 0;
  } catch {
    return 0;
  }
}

export function saveLastSeenCancel(salonSlug: string, id: number) {
  try {
    window.localStorage.setItem(`peluqueria.lastSeenCancel.${salonSlug}`, String(id));
  } catch {
    // nada
  }
}

export function readLastSeen(salonSlug: string): number {
  try {
    return Number(window.localStorage.getItem(`peluqueria.lastSeen.${salonSlug}`) ?? 0) || 0;
  } catch {
    return 0;
  }
}

export function saveLastSeen(salonSlug: string, id: number) {
  try {
    window.localStorage.setItem(`peluqueria.lastSeen.${salonSlug}`, String(id));
  } catch {
    // sin almacenamiento
  }
}
