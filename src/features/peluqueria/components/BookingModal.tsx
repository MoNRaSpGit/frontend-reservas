import { useState, type FormEvent } from "react";
import { clearRememberedClient, loadRememberedClient } from "../peluqueria.session";
import type { PeluqueriaServiceItem } from "../peluqueria.types";
import { ServiceChooser, SimpleServiceChooser } from "./ServicePicker";

type BookingModalProps = {
  dateLabel: string;
  time: string;
  barberName: string;
  services?: PeluqueriaServiceItem[];
  // 1 = completa (tipos, precios, total); 2 = simple (Manos / Pies / Manos y pies).
  serviceVersion?: 1 | 2;
  isSubmitting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: (clientName: string, clientPhone: string, serviceIds: string[], serviceGroups: string[]) => void;
};

export function BookingModal({ dateLabel, time, barberName, services = [], serviceVersion = 1, isSubmitting, errorMessage, onCancel, onConfirm }: BookingModalProps) {
  // Si este celular ya reservo antes, se le pregunta "¿sos vos?" en vez de
  // pedirle todo de nuevo. "No soy yo" borra lo recordado y muestra el formulario.
  const [remembered, setRemembered] = useState(loadRememberedClient);
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [serviceGroups, setServiceGroups] = useState<string[]>([]);
  const chooser =
    services.length === 0 ? null : serviceVersion === 2 ? (
      <SimpleServiceChooser services={services} selectedGroups={serviceGroups} onChange={setServiceGroups} disabled={isSubmitting} />
    ) : (
      <ServiceChooser services={services} selectedIds={serviceIds} onChange={setServiceIds} time={time} disabled={isSubmitting} />
    );
  // Solo se manda lo de la version que se ve.
  const sentIds = serviceVersion === 2 ? [] : serviceIds;
  const sentGroups = serviceVersion === 2 ? serviceGroups : [];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!clientName.trim() || !clientPhone.trim() || isSubmitting) return;
    onConfirm(clientName.trim(), clientPhone.trim(), sentIds, sentGroups);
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
              <button type="button" className="primary-button" disabled={isSubmitting} onClick={() => onConfirm(remembered.name, remembered.phone, sentIds, sentGroups)}>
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
