// Pagina propia de un local ("<base>/katy/", ver salonPages.json): sin hash
// es el link de la clienta de ese local. Devuelve el local o null.
export function readPathSlug(): string | null {
  const base = import.meta.env.BASE_URL;
  const path = window.location.pathname;
  if (!path.startsWith(base)) return null;
  const rest = path.slice(base.length).replace(/\/(index\.html)?$/, "");
  return /^[a-z0-9-]+$/i.test(rest) ? rest.toLowerCase() : null;
}
