import { useState } from "react";
import type { PeluqueriaServiceItem } from "../peluqueria.types";

export function formatServicePrice(price: number | null): string {
  return price === null ? "" : `$${price.toLocaleString("es-UY")}`;
}

type ServiceChooserProps = {
  services: PeluqueriaServiceItem[];
  selectedId: string;
  onChange: (serviceId: string) => void;
  disabled?: boolean;
};

// "¿Qué te hacés? (opcional)" dentro de la ventana de reserva (03/12/2026,
// pedido: la reserva sigue siendo por hora; el servicio es un extra). Primero
// los grupos (Manos / Pies); al tocar uno se despliegan sus opciones. Los
// precios se ven solo si toca "Ver precios".
export function ServiceChooser({ services, selectedId, onChange, disabled }: ServiceChooserProps) {
  const groups = [...new Set(services.map((service) => service.group))];
  const selected = services.find((service) => service.id === selectedId);
  const [openGroup, setOpenGroup] = useState<string | null>(selected?.group ?? null);
  const [showPrices, setShowPrices] = useState(false);
  const hasPrices = services.some((service) => service.price !== null);

  return (
    <div className="service-chooser">
      <div className="service-chooser-head">
        <span>
          ¿Qué te hacés? <em>(opcional)</em>
        </span>
        {hasPrices ? (
          <button type="button" className="service-prices-link" onClick={() => setShowPrices((current) => !current)}>
            {showPrices ? "Ocultar precios" : "Ver precios"}
          </button>
        ) : null}
      </div>

      <div className="service-chips">
        {groups.map((group) => (
          <button
            key={group}
            type="button"
            className={openGroup === group ? "service-chip service-chip-active" : "service-chip"}
            aria-pressed={openGroup === group}
            disabled={disabled}
            onClick={() => {
              const next = openGroup === group ? null : group;
              setOpenGroup(next);
              if (selected && selected.group !== next) onChange("");
            }}
          >
            {group}
          </button>
        ))}
      </div>

      {openGroup ? (
        <div className="service-options">
          {services
            .filter((service) => service.group === openGroup)
            .map((service) => (
              <button
                key={service.id}
                type="button"
                className={service.id === selectedId ? "service-option service-option-active" : "service-option"}
                aria-pressed={service.id === selectedId}
                disabled={disabled}
                onClick={() => onChange(service.id === selectedId ? "" : service.id)}
              >
                <span>{service.name}</span>
                {showPrices && service.price !== null ? <strong>{formatServicePrice(service.price)}</strong> : null}
              </button>
            ))}
        </div>
      ) : null}
    </div>
  );
}
