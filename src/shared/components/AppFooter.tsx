import { useEffect, useState } from "react";
import { readPathSlug } from "../../features/peluqueria/pathSlug";

// Firma de Logic Lab (04/12/2026, pedido del usuario + Marketing): solo
// "Logic Lab" con el loguito, chiquito y apagado abajo a la derecha, igual que
// en el video de Lalita. Sale SOLO en la pagina de reservas de la clienta
// ("/<local>/" o #/<local>); no en el panel del dueño, el login ni #/demo/ver.
// 13/12/2026: tambien en las paginas propias ("/lalita/", "/katy/"), que antes no
// la mostraban, y al tocarla abre el WhatsApp de Logic Lab (pedido del usuario).
const LOGIC_LAB_WHATSAPP = "https://wa.me/59892945696?text=" + encodeURIComponent("Hola Logic Lab, vi su sistema de reservas y quiero consultar.");

export function isClientPage(): boolean {
  const hash = window.location.hash.replace(/^#\/?/, "");
  if (hash === "") return readPathSlug() !== null;
  if (hash === "admin") return false;
  const section = hash.split("/")[1];
  return !section;
}

export function AppFooter() {
  const [visible, setVisible] = useState(isClientPage);

  useEffect(() => {
    const update = () => setVisible(isClientPage());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  if (!visible) return null;
  return (
    <footer className="app-footer">
      <a href={LOGIC_LAB_WHATSAPP} target="_blank" rel="noopener noreferrer" aria-label="Escribir a Logic Lab por WhatsApp">
        <img src={`${import.meta.env.BASE_URL}logo-logiclab-blanco.png`} alt="" />
        <span>Logic Lab</span>
      </a>
    </footer>
  );
}
