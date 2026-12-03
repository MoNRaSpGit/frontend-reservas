// Estilos de la pagina de reservas (03/12/2026, pedido para Lalita Nails):
// la clienta del local elige en SU celular. Solo cambian colores y fondo.
export type SalonTheme = "estandar" | "rosa" | "nude" | "lavanda" | "verdeagua";

export const SALON_THEMES: { id: SalonTheme; label: string; bg: string; dots: [string, string] }[] = [
  { id: "estandar", label: "Estándar", bg: "#0c0b16", dots: ["#8b5cf6", "#ff3d9a"] },
  { id: "rosa", label: "Rosa", bg: "#fff1f6", dots: ["#e0457f", "#ff8ab4"] },
  { id: "nude", label: "Nude", bg: "#f8f0e9", dots: ["#b9785f", "#e2a48e"] },
  { id: "lavanda", label: "Lavanda", bg: "#f5f1ff", dots: ["#8c6be0", "#e08fd0"] },
  { id: "verdeagua", label: "Verde agua", bg: "#eefaf7", dots: ["#1f9e8f", "#f39ab5"] }
];

// Locales que tienen el menu de estilos. Los demas (ej. Olympia) quedan como siempre.
const THEMED_SALONS = new Set(["lalita"]);
const STORAGE_KEY = "frontend-reservas.theme";

export function salonHasThemes(slug: string) {
  return THEMED_SALONS.has(slug);
}

export function loadSalonTheme(): SalonTheme {
  const saved = localStorage.getItem(STORAGE_KEY);
  return SALON_THEMES.some((theme) => theme.id === saved) ? (saved as SalonTheme) : "estandar";
}

export function applySalonTheme(theme: SalonTheme | null) {
  if (!theme || theme === "estandar") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", theme);
}

export function saveSalonTheme(theme: SalonTheme) {
  localStorage.setItem(STORAGE_KEY, theme);
  applySalonTheme(theme);
}
