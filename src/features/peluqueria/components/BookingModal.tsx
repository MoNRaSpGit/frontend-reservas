import { useState, type FormEvent } from "react";
import { clearRememberedClient, loadRememberedClient } from "../peluqueria.session";
import type { PeluqueriaServiceItem } from "../peluqueria.types";
import { ServiceChooser } from "./ServicePicker";

type BookingModalProps = {
  dateLabel: string;
  time: string;
  barberName: string;
  services?: PeluqueriaServiceItem[];
  isSubmitting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: (clientName: string, clientPhone: string, serviceIds: string[]) => void;
};

export function BookingModal({ dateLabel, time, barberName, services = [], isSubmitting, errorMessage, onCancel, onConfirm }: BookingModalProps) {
  // Si este celular ya reservo antes, se le pregunta "¿sos vos?" en vez de
  // pedirle todo de nuevo. "No soy yo" borra lo recordado y muestra el formulario.
  const [remembered, setRemembered] = useState(loadRememberedClient);
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const chooser =
    services.length > 0 ? (
      <ServiceChooser services={services} selectedIds={serviceIds} onChange={setServiceIds} time={time} disabled={isSubmitting} />
    ) : null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clientName.trim() || !clientPhone.trim() || isSubmitting) return;
    onConfirm(clientName.trim(), clientPhone.trim(), serviceIds);
  }

  function handleNotMe() {
    clearRememberedClient();
    setRemembered(null);
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="booking-modal-title">
        <h2 id="booking-modal-title">{remembered ? `¿Sos ${remembered.name}?` : "Reservá tu turno"}</h2>
        <p className="modal-slot-summary">
          {dateLabel} a las <strong>{time}</strong> con {barberName}
        </p>

        {remembered ? (
          <>
            <p className="remembered-card">
              <strong>{remembered.name}</strong>
              <span>{remembered.phone}</span>
            </p>

            {chooser}

            {errorMessage ? <p className="modal-error">{errorMessage}</p> : null}

            <div className="modal-actions">
              <button type="button" className="ghost-button" onClick={onCancel} disabled={isSubmitting}>
                Cancelar
              </button>
              <button type="button" className="primary-button" disabled={isSubmitting} onClick={() => onConfirm(remembered.name, remembered.phone, serviceIds)}>
                {isSubmitting ? "Reservando…" : "Sí, soy yo"}
              </button>
            </div>
            <button type="button" className="not-me-link" onClick={handleNotMe} disabled={isSubmitting}>
              No soy {remembered.name}
            </button>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            <label className="modal-field">
              <span>Nombre</span>
              <input
                type="text"
                value={clientName}
                onChange={(event) => setClientName(event.target.value)}
                placeholder="¿Cómo te llamás?"
                autoFocus
                disabled={isSubmitting}
              />
            </label>

            <label className="modal-field">
              <span>Celular</span>
              <input
                type="tel"
                value={clientPhone}
                onChange={(event) => setClientPhone(event.target.value)}
                placeholder="099123456"
                disabled={isSubmitting}
              />
            </label>

            {chooser}

            <p className="remember-hint">Guardamos tus datos en este celular para que la próxima reserva sea más rápida.</p>

            {errorMessage ? <p className="modal-error">{errorMessage}</p> : null}

            <div className="modal-actions">
              <button type="button" className="ghost-button" onClick={onCancel} disabled={isSubmitting}>
                Cancelar
              </button>
              <button type="submit" className="primary-button" disabled={isSubmitting || !clientName.trim() || !clientPhone.trim()}>
                {isSubmitting ? "Reservando…" : "Confirmar"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
