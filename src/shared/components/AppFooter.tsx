import { useEffect, useState } from "react";

// Firma de Logic Lab (04/12/2026, pedido del usuario + Marketing): solo
// "Logic Lab" con el loguito, chiquito y apagado abajo a la derecha, igual que
// en el video de Lalita. Sale SOLO en la pagina de reservas de la clienta
// (#/<local>); no en el panel del dueño, el login ni #/demo/ver.
function isClientPage(): boolean {
  const hash = window.location.hash.replace(/^#\/?/, "");
  if (hash === "" || hash === "admin") return false;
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
      <a href="https://logiclabuy.com/" target="_blank" rel="noopener noreferrer" aria-label="Logic Lab">
        <img src={`${import.meta.env.BASE_URL}logo-logiclab-blanco.png`} alt="" />
        <span>Logic Lab</span>
      </a>
    </footer>
  );
}
