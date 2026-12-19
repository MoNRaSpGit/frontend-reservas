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
  // Cartel de condiciones (ej. cancelaciones): hay que tocar "Aceptar" antes de reservar.
  policy?: string | null;
  isSubmitting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: (clientName: string, clientPhone: string, serviceIds: string[], serviceGroups: string[]) => void;
};

// Celular de Uruguay (04/12/2026): 09X XXX XXX, 9 digitos. Se ve con espacios
// mientras se escribe y se manda sin espacios.
function phoneDigits(value: string) {
  return value.replace(/\D/g, "").slice(0, 9);
}
function formatPhone(value: string) {
  const digits = phoneDigits(value);
  return [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6, 9)].filter(Boolean).join(" ");
}
function isValidPhone(value: string) {
  return /^09\d{7}$/.test(phoneDigits(value));
}

export function BookingModal({ dateLabel, time, barberName, services = [], serviceVersion = 1, policy = null, isSubmitting, errorMessage, onCancel, onConfirm: confirmBooking }: BookingModalProps) {
  // Con cartel de condiciones: primero se muestra y recien al "Aceptar" se reserva.
  const [pending, setPending] = useState<Parameters<BookingModalProps["onConfirm"]> | null>(null);
  const onConfirm: BookingModalProps["onConfirm"] = (...args) => {
    if (policy) setPending(args);
    else confirmBooking(...args);
  };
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
    if (!clientName.trim() || !isValidPhone(clientPhone) || isSubmitting) return;
    onConfirm(clientName.trim(), phoneDigits(clientPhone), sentIds, sentGroups);
  }

  function handleNotMe() {
    clearRememberedClient();
    setRemembered(null);
  }

  if (policy && pending) {
    return (
      <div className="modal-backdrop" role="presentation">
        <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="policy-modal-title">
          <h2 id="policy-modal-title">Antes de reservar</h2>
          <p className="policy-text">{policy}</p>
          {errorMessage ? <p className="modal-error">{errorMessage}</p> : null}
          <div className="modal-actions">
            <button type="button" className="ghost-button" onClick={() => setPending(null)} disabled={isSubmitting}>
              Volver
            </button>
            <button type="button" className="primary-button" disabled={isSubmitting} onClick={() => confirmBooking(...pending)}>
              {isSubmitting ? "Reservando…" : "Aceptar"}
            </button>
          </div>
        </div>
      </div>
    );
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
                {isSubmitting ? "Reservando…" : "Reservar"}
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
                inputMode="numeric"
                autoComplete="tel"
                value={clientPhone}
                onChange={(event) => setClientPhone(formatPhone(event.target.value))}
                placeholder="099 123 456"
                disabled={isSubmitting}
              />
              {phoneDigits(clientPhone).length > 0 && !isValidPhone(clientPhone) ? (
                <small className="phone-hint">Celular de 9 números que empiece con 09 (ej. 099 123 456)</small>
              ) : null}
            </label>

            {chooser}

            <p className="remember-hint">Guardamos tus datos en este celular para que la próxima reserva sea más rápida.</p>

            {errorMessage ? <p className="modal-error">{errorMessage}</p> : null}

            <div className="modal-actions">
              <button type="button" className="ghost-button" onClick={onCancel} disabled={isSubmitting}>
                Cancelar
              </button>
              <button type="submit" className="primary-button" disabled={isSubmitting || !clientName.trim() || !isValidPhone(clientPhone)}>
                {isSubmitting ? "Reservando…" : "Confirmar"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
