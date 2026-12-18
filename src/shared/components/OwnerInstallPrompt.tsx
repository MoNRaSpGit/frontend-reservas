import { useEffect, useState } from "react";
import { InstallPrompt } from "./InstallPrompt";
import { isClientPage } from "./AppFooter";

// Ayudante de instalacion (18/12/2026): se muestra solo al DUEÑO (entrada,
// login y panel), no en la pagina donde la clienta reserva. Mientras tanto
// sigue escuchando el aviso del navegador para no perderlo.
export function OwnerInstallPrompt() {
  const [enabled, setEnabled] = useState(() => !isClientPage());

  useEffect(() => {
    const update = () => setEnabled(!isClientPage());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  return <InstallPrompt appLabel="tu equipo" iconFile="icono-192.png" enabled={enabled} />;
}
