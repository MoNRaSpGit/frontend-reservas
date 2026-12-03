import { useState } from "react";
import { cancelOwnerReservation, PeluqueriaUnauthorizedError } from "../peluqueria.client";
import type { PeluqueriaReservation } from "../peluqueria.types";
import { dayName, shortDate } from "./panelDates";

type CancelTurnModalProps = {
  token: string | null;
  reservation: PeluqueriaReservation;
  onClose: () => void;
  onCancelled: () => void;
  onUnauthorized: () => void;
};

// Pregunta antes de cancelar un turno desde el panel del dueño (01/12/2026).
export function CancelTurnModal({ token, reservation, onClose, onCancelled, onUnauthorized }: CancelTurnModalProps) {
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [year, month, day] = reservation.date.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  async function confirm() {
    setIsSending(true);
    setErrorMessage(null);
    try {
      await cancelOwnerReservation(token, reservation.id);
      onCancelled();
    } catch (error) {
      if (error instanceof PeluqueriaUnauthorizedError) return onUnauthorized();
      setErrorMessage(error instanceof Error ? error.message : "No se pudo cancelar. Probá de nuevo.");
      setIsSending(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal-card" role="alertdialog" aria-modal="true" aria-labelledby="cancel-turn-title">
        <h2 id="cancel-turn-title">¿Seguro que querés cancelar?</h2>
        <p className="modal-slot-summary">
          Turno de <strong>{reservation.clientName}</strong>, {dayName(date)} {shortDate(date)} a las <strong>{reservation.time}</strong> con{" "}
          {reservation.peluquero}.
        </p>
        <p className="remember-hint">Se borra y el horario vuelve a quedar libre. No se puede deshacer.</p>

        {errorMessage ? <p className="modal-error">{errorMessage}</p> : null}

        <div className="modal-actions">
          <button type="button" className="ghost-button" onClick={onClose} disabled={isSending}>
            No, volver
          </button>
          <button type="button" className="primary-button danger-button" onClick={() => void confirm()} disabled={isSending}>
            {isSending ? "Cancelando…" : "Sí, cancelar"}
          </button>
        </div>
      </div>
    </div>
  );
}
