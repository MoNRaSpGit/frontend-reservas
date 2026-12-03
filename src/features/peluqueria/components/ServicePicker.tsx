import { useState } from "react";
import type { PeluqueriaServiceItem } from "../peluqueria.types";

export function formatServicePrice(price: number | null): string {
  return price === null ? "" : `$${price.toLocaleString("es-UY")}`;
}

type ServiceChooserProps = {
  services: PeluqueriaServiceItem[];
  selectedIds: string[];
  onChange: (serviceIds: string[]) => void;
  time: string;
  disabled?: boolean;
};

// "¿Qué te hacés? (opcional)" dentro de la ventana de reserva (03/12/2026).
// La reserva sigue siendo por hora; esto es un extra. Se puede elegir UNA
// opcion por grupo (ej. manos Y pies) y abajo se arma el resumen con el total.
export function ServiceChooser({ services, selectedIds, onChange, time, disabled }: ServiceChooserProps) {
  const groups = [...new Set(services.map((service) => service.group))];
  const selected = services.filter((service) => selectedIds.includes(service.id));
  const [openGroups, setOpenGroups] = useState<string[]>(() => [...new Set(selected.map((service) => service.group))]);
  const [showPrices, setShowPrices] = useState(false);
  const hasPrices = services.some((service) => service.price !== null);
  const total = selected.reduce((sum, service) => sum + (service.price ?? 0), 0);

  function toggleGroup(group: string) {
    setOpenGroups((current) => (current.includes(group) ? current.filter((item) => item !== group) : [...current, group]));
  }

  // Una por grupo: elegir otra del mismo grupo la reemplaza; tocar la elegida la saca.
  function toggleService(service: PeluqueriaServiceItem) {
    if (selectedIds.includes(service.id)) {
      onChange(selectedIds.filter((id) => id !== service.id));
      return;
    }
    const sameGroup = new Set(services.filter((item) => item.group === service.group).map((item) => item.id));
    onChange([...selectedIds.filter((id) => !sameGroup.has(id)), service.id]);
  }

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
        {groups.map((group) => {
          const isActive = openGroups.includes(group) || selected.some((service) => service.group === group);
          return (
            <button
              key={group}
              type="button"
              className={isActive ? "service-chip service-chip-active" : "service-chip"}
              aria-expanded={openGroups.includes(group)}
              disabled={disabled}
              onClick={() => toggleGroup(group)}
            >
              {group}
            </button>
          );
        })}
      </div>

      {groups
        .filter((group) => openGroups.includes(group))
        .map((group) => (
          <div key={group} className="service-options">
            {groups.length > 1 ? <span className="service-options-title">{group}</span> : null}
            {services
              .filter((service) => service.group === group)
              .map((service) => {
                const isSelected = selectedIds.includes(service.id);
                return (
                  <button
                    key={service.id}
                    type="button"
                    className={isSelected ? "service-option service-option-active" : "service-option"}
                    aria-pressed={isSelected}
                    disabled={disabled}
                    onClick={() => toggleService(service)}
                  >
                    <span>
                      {isSelected ? "✓ " : ""}
                      {service.name}
                    </span>
                    {showPrices && service.price !== null ? <strong>{formatServicePrice(service.price)}</strong> : null}
                  </button>
                );
              })}
          </div>
        ))}

      {selected.length > 0 ? (
        <div className="service-summary" aria-live="polite">
          <span className="service-summary-title">Tu turno de las {time}</span>
          {selected.map((service) => (
            <div key={service.id} className="service-summary-row">
              <span>
                {service.group}: {service.name}
              </span>
              <span>{formatServicePrice(service.price)}</span>
            </div>
          ))}
          {total > 0 ? (
            <div className="service-summary-row service-summary-total">
              <span>Total</span>
              <span>{formatServicePrice(total)}</span>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

type SimpleServiceChooserProps = {
  services: PeluqueriaServiceItem[];
  selectedGroups: string[];
  onChange: (groups: string[]) => void;
  disabled?: boolean;
};

// VERSION 2, la simple (03/12/2026): sin tipos ni precios, solo "¿qué te
// hacés?" con botones grandes: Manos / Pies / Manos y pies. Una sola opcion.
export function SimpleServiceChooser({ services, selectedGroups, onChange, disabled }: SimpleServiceChooserProps) {
  const groups = [...new Set(services.map((service) => service.group))];
  const options: { label: string; groups: string[] }[] = groups.map((group) => ({ label: group, groups: [group] }));
  if (groups.length === 2) {
    options.push({ label: `${groups[0]} y ${groups[1].toLowerCase()}`, groups });
  }
  const selectedKey = [...selectedGroups].sort().join("|");

  return (
    <div className="service-chooser">
      <div className="service-chooser-head">
        <span>
          ¿Qué te hacés? <em>(opcional)</em>
        </span>
      </div>
      <div className="service-simple-options">
        {options.map((option) => {
          const key = [...option.groups].sort().join("|");
          const isSelected = key === selectedKey;
          return (
            <button
              key={key}
              type="button"
              className={isSelected ? "service-simple-option service-simple-option-active" : "service-simple-option"}
              aria-pressed={isSelected}
              disabled={disabled}
              onClick={() => onChange(isSelected ? [] : option.groups)}
            >
              {isSelected ? "✓ " : ""}
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
