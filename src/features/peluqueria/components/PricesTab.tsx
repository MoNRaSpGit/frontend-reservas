import type { PeluqueriaServiceItem } from "../peluqueria.types";
import { formatServicePrice } from "./ServicePicker";

export type ClientTab = "reservar" | "precios" | "trabajos";

// Pestañas de la pagina de la clienta (04/12/2026, pedido para Lalita):
// "Reservar" (lo de siempre) y "Precios" con un $ bien visible, para que la
// gente los vea. Solo aparecen si el local tiene servicios con precio.
export function ClientTabs({ tab, onChange, showPrices = true, showWork = false }: { tab: ClientTab; onChange: (tab: ClientTab) => void; showPrices?: boolean; showWork?: boolean }) {
  const count = 1 + (showPrices ? 1 : 0) + (showWork ? 1 : 0);
  return (
    <div className={count === 3 ? "client-tabs client-tabs-3" : "client-tabs"} role="tablist" aria-label="Secciones">
      <button type="button" role="tab" aria-selected={tab === "reservar"} className={tab === "reservar" ? "client-tab client-tab-active" : "client-tab"} onClick={() => onChange("reservar")}>
        <span className="client-tab-icon" aria-hidden="true">
          📅
        </span>
        Reservar
      </button>
      {showPrices ? (
      <button type="button" role="tab" aria-selected={tab === "precios"} className={tab === "precios" ? "client-tab client-tab-active" : "client-tab"} onClick={() => onChange("precios")}>
        <span className="client-tab-icon client-tab-money" aria-hidden="true">
          $
        </span>
        Precios
      </button>
      ) : null}
      {showWork ? (
        <button type="button" role="tab" aria-selected={tab === "trabajos"} className={tab === "trabajos" ? "client-tab client-tab-active" : "client-tab"} onClick={() => onChange("trabajos")}>
          <span className="client-tab-icon" aria-hidden="true">
            📷
          </span>
          Mis trabajos
        </button>
      ) : null}
    </div>
  );
}

// Solo la lista: cada grupo (Manos, Pies) con sus servicios y precio. Nada mas.
export function PricesList({ services, onBook }: { services: PeluqueriaServiceItem[]; onBook: () => void }) {
  const groups = [...new Set(services.map((service) => service.group))];
  return (
    <div className="prices-list">
      {groups.map((group) => (
        <section key={group} className="prices-group">
          <h2>{group}</h2>
          <ul>
            {services
              .filter((service) => service.group === group)
              .map((service) => (
                <li key={service.id}>
                  <span>{service.name}</span>
                  <strong>{service.price !== null ? formatServicePrice(service.price) : "Consultar"}</strong>
                </li>
              ))}
          </ul>
        </section>
      ))}
      <button type="button" className="primary-button prices-book" onClick={onBook}>
        Reservar turno
      </button>
    </div>
  );
}

export function hasPrices(services: PeluqueriaServiceItem[]) {
  return services.some((service) => service.price !== null);
}
