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
// VERSION 1 (completa). Botones Manos / Pies (muestra SOLO ese grupo) y abajo
// "Manos y pies" (muestra los dos juntos). Una opcion por grupo; al cambiar de
// boton se sacan las elegidas de los grupos que ya no se ven. Abajo, el resumen.
export function ServiceChooser({ services, selectedIds, onChange, time, disabled }: ServiceChooserProps) {
  const groups = [...new Set(services.map((service) => service.group))];
  const selected = services.filter((service) => selectedIds.includes(service.id));
  const ALL = "__all__";
  const [tab, setTab] = useState<string | null>(() => {
    const chosenGroups = [...new Set(selected.map((service) => service.group))];
    return chosenGroups.length > 1 ? ALL : (chosenGroups[0] ?? null);
  });
  const [showPrices, setShowPrices] = useState(false);
  const hasPrices = services.some((service) => service.price !== null);
  const total = selected.reduce((sum, service) => sum + (service.price ?? 0), 0);
  const visibleGroups = tab === ALL ? groups : tab ? [tab] : [];

  function chooseTab(next: string) {
    if (next === tab) return;
    setTab(next);
    const keep = new Set(next === ALL ? groups : [next]);
    onChange(selectedIds.filter((id) => keep.has(services.find((service) => service.id === id)?.group ?? "")));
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

  const tabButton = (key: string, label: string, wide = false) => (
    <button
      key={key}
      type="button"
      className={`service-tab${wide ? " service-tab-wide" : ""}${tab === key ? " service-tab-active" : ""}`}
      aria-pressed={tab === key}
      disabled={disabled}
      onClick={() => chooseTab(key)}
    >
      {label}
    </button>
  );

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

      <div className="service-tabs">
        {groups.map((group) => tabButton(group, group))}
        {groups.length === 2 ? tabButton(ALL, `${groups[0]} y ${groups[1].toLowerCase()}`, true) : null}
      </div>

      {visibleGroups.map((group) => (
        <div key={group} className="service-options">
          {visibleGroups.length > 1 ? <span className="service-options-title">{group}</span> : null}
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
