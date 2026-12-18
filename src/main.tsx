import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PeluqueriaApp } from "./features/peluqueria/PeluqueriaApp";
import { AppFooter } from "./shared/components/AppFooter";
import { AppUpdateNotice } from "./shared/components/AppUpdateNotice";
import { OwnerInstallPrompt } from "./shared/components/OwnerInstallPrompt";
import "./styles/global.css";

// PWA (02/10/2026): solo en produccion -- en dev el service worker viejo
// quedaria cacheando contra el propio servidor de Vite y daria mas
// problemas que soluciones (mismo criterio que frontend-gym).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PeluqueriaApp />
    <AppFooter />
    <AppUpdateNotice />
    <OwnerInstallPrompt />
  </StrictMode>
);

// Saca la pantalla de apertura (ver index.html): se queda hasta que pasa ~1 s desde
// que abrio la pagina, para que se alcance a ver el logo girando aunque cargue rapido.
const splash = document.getElementById("splash");
if (splash) {
  window.setTimeout(() => {
    splash.classList.add("splash--out");
    window.setTimeout(() => splash.remove(), 450);
  }, Math.max(0, 1100 - performance.now()));
}
