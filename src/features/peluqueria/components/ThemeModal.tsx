import { createPortal } from "react-dom";
import { SALON_THEMES, type SalonTheme } from "../peluqueria.theme";

// "Apariencia" del dueño (03/12/2026): al tocar un estilo se guarda y se ve
// al instante; sus clientes lo ven igual en el link.
export function ThemeModal({ theme, saving, errorMessage, onPick, onClose }: { theme: SalonTheme; saving: boolean; errorMessage: string | null; onPick: (theme: SalonTheme) => void; onClose: () => void }) {
  return createPortal(
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="theme-modal-title" onClick={(event) => event.stopPropagation()}>
        <h2 id="theme-modal-title">Apariencia</h2>
        <p className="modal-slot-summary">Elegí los colores. Tus clientes ven tu link igual.</p>
        <div className="theme-grid">
          {SALON_THEMES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={item.id === theme ? "theme-card theme-card-active" : "theme-card"}
              aria-pressed={item.id === theme}
              disabled={saving}
              onClick={() => onPick(item.id)}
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
        {errorMessage ? <p className="modal-error">{errorMessage}</p> : null}
        <div className="modal-actions">
          <button type="button" className="primary-button" onClick={onClose} disabled={saving}>
            {saving ? "Guardando…" : "Listo"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
