import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { loadRememberedClient } from "../peluqueria.session";
import { SALON_THEMES, type SalonTheme } from "../peluqueria.theme";

// Circulito arriba a la derecha en la pagina de reservas (03/12/2026): abre
// "Apariencia" para cambiar los colores. Si el celular ya reservo, muestra la
// inicial de la clienta; si no, un engranaje.
export function ClientMenu({ theme, onThemeChange }: { theme: SalonTheme; onThemeChange: (theme: SalonTheme) => void }) {
  const [open, setOpen] = useState(false);
  const [showThemes, setShowThemes] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const remembered = loadRememberedClient();

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div className="user-menu" ref={rootRef}>
      <button type="button" className="user-menu-button" aria-haspopup="menu" aria-expanded={open} aria-label="Menú" onClick={() => setOpen((current) => !current)}>
        {remembered ? remembered.name.charAt(0).toUpperCase() : "⚙"}
      </button>
      {open ? (
        <div className="user-menu-panel" role="menu">
          {remembered ? <span className="user-menu-name">{remembered.name}</span> : null}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setShowThemes(true);
            }}
          >
            🎨 Apariencia
          </button>
        </div>
      ) : null}

      {showThemes ? createPortal(
        <div className="modal-backdrop" role="presentation" onClick={() => setShowThemes(false)}>
          <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="theme-modal-title" onClick={(event) => event.stopPropagation()}>
            <h2 id="theme-modal-title">Apariencia</h2>
            <p className="modal-slot-summary">Elegí los colores que más te gusten.</p>
            <div className="theme-grid">
              {SALON_THEMES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={item.id === theme ? "theme-card theme-card-active" : "theme-card"}
                  aria-pressed={item.id === theme}
                  onClick={() => onThemeChange(item.id)}
                >
                  <span className="theme-swatch" style={{ background: item.bg }}>
                    <i style={{ background: item.dots[0] }} />
                    <i style={{ background: item.dots[1] }} />
                  </span>
                  {item.id === theme ? "✓ " : ""}
                  {item.label}
                </button>
              ))}
            </div>
            <div className="modal-actions">
              <button type="button" className="primary-button" onClick={() => setShowThemes(false)}>
                Listo
              </button>
            </div>
          </div>
        </div>,
        document.body
      ) : null}
    </div>
  );
}
