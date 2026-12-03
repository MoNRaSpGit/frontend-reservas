import type { PeluqueriaServiceItem } from "../peluqueria.types";

type ServicePickerProps = {
  services: PeluqueriaServiceItem[];
  onSelect: (service: PeluqueriaServiceItem) => void;
};

export function formatServicePrice(price: number | null): string {
  return price === null ? "" : `$${price.toLocaleString("es-UY")}`;
}

// Paso 0 (03/12/2026, locales con servicios, ej. manicura): la clienta elige
// que se va a hacer, agrupado (Manos / Pies) y con el precio a la vista.
export function ServicePicker({ services, onSelect }: ServicePickerProps) {
  const groups = [...new Set(services.map((service) => service.group))];

  return (
    <div className="peluqueria-page">
      <header className="peluqueria-header">
        <h1>
          ¿Qué te <span className="grad">hacés</span>?
        </h1>
        <p>Elegí el servicio y después el día y la hora.</p>
      </header>

      {groups.map((group) => (
        <section key={group} className="service-group">
          <h2 className="service-group-title">{group}</h2>
          <div className="peluquero-picker-list">
            {services
              .filter((service) => service.group === group)
              .map((service) => (
                <button key={service.id} type="button" className="peluquero-card service-card" onClick={() => onSelect(service)}>
                  <span className="peluquero-card-nombre">{service.name}</span>
                  <span className="service-card-price">{formatServicePrice(service.price)}</span>
                  <span className="peluquero-card-arrow">→</span>
                </button>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
