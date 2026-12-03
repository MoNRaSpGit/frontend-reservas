import { useMemo, useState, type FormEvent } from "react";
import { createOwnerReservation, PeluqueriaSlotTakenError, PeluqueriaUnauthorizedError } from "../peluqueria.client";
import { buildSlotsForWeekday, buildUpcomingSalonDays, isSlotInThePast, workerWord } from "../peluqueria.shared";
import type { PeluqueriaReservation, PeluqueriaSalon } from "../peluqueria.types";

type AddTurnModalProps = {
  salon: PeluqueriaSalon;
  // null = demo (sin login).
  token: string | null;
  reservations: PeluqueriaReservation[];
  onClose: () => void;
  onSaved: (id: number, summary: string) => void;
  // El horario se ocupo mientras tanto: volver a pedir las reservas.
  onReload: () => void;
  onUnauthorized: () => void;
};

// "Agregar turno" del dueño (01/12/2026): barbero, dia, horario libre y nombre.
// Queda como una reserva mas, asi que sus clientes lo ven ocupado. Puede
// anotar un horario de hoy que ya empezo (alguien que cayo al local).
export function AddTurnModal({ salon, token, reservations, onClose, onSaved, onReload, onUnauthorized }: AddTurnModalProps) {
  const days = useMemo(() => buildUpcomingSalonDays(salon.schedule), [salon.schedule]);
  const [barberId, setBarberId] = useState(salon.barbers[0]?.id ?? 0);
  const [dateKey, setDateKey] = useState(days[0]?.dateKey ?? "");
  const [time, setTime] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const services = salon.services ?? [];
  const [serviceId, setServiceId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const day = days.find((item) => item.dateKey === dateKey);
  const slots = day ? buildSlotsForWeekday(salon.schedule, day.weekday) : [];
  const takenBy = new Map(
    reservations.filter((item) => item.barberId === barberId && item.date === dateKey).map((item) => [item.time, item.clientName])
  );
  const canSave = Boolean(barberId && day && time && !takenBy.has(time) && name.trim().length >= 2) && !isSaving;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || !day) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const saved = await createOwnerReservation(token, {
        barberId,
        date: dateKey,
        time,
        clientName: name.trim(),
        clientPhone: phone.trim() || undefined,
        serviceId: serviceId || undefined
      });
      onSaved(saved.id, `${name.trim()}, ${day.weekdayLabel.toLowerCase()} ${day.dayNumber} a las ${time}`);
    } catch (error) {
      if (error instanceof PeluqueriaUnauthorizedError) return onUnauthorized();
      if (error instanceof PeluqueriaSlotTakenError) {
        setTime("");
        onReload();
      }
      setErrorMessage(error instanceof Error ? error.message : "No se pudo agendar. Probá de nuevo.");
      setIsSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <form className="modal-card add-turn" role="dialog" aria-modal="true" aria-labelledby="add-turn-title" onSubmit={handleSubmit}>
        <h2 id="add-turn-title">Agregar turno</h2>

        {salon.barbers.length > 1 ? (
          <div className="add-turn-barbers" role="group" aria-label={`Elegí el ${workerWord(salon.name)}`}>
            {salon.barbers.map((barber) => (
              <button
                key={barber.id}
                type="button"
                className={barber.id === barberId ? "admin-tab admin-tab-active" : "admin-tab"}
                aria-pressed={barber.id === barberId}
                onClick={() => {
                  setBarberId(barber.id);
                  setTime("");
                }}
              >
                {barber.name}
              </button>
            ))}
          </div>
        ) : null}

        <div className="day-picker">
          {days.map((item) => (
            <button
              key={item.dateKey}
              type="button"
              className={item.dateKey === dateKey ? "day-chip day-chip-active" : "day-chip"}
              onClick={() => {
                setDateKey(item.dateKey);
                setTime("");
              }}
            >
              <span className="day-chip-weekday">{item.weekdayLabel.slice(0, 3)}</span>
              <span className="day-chip-number">{item.dayNumber}</span>
              <span className="day-chip-month">{item.monthLabel.slice(0, 3)}</span>
            </button>
          ))}
        </div>

        <div className="slots-grid">
          {slots.map((slot) => {
            const taken = takenBy.get(slot);
            const className = taken
              ? "slot-button slot-button-disabled"
              : slot === time
                ? "slot-button add-turn-selected"
                : isSlotInThePast(dateKey, slot)
                  ? "slot-button add-turn-past"
                  : "slot-button";
            return (
              <button key={slot} type="button" className={className} disabled={Boolean(taken)} aria-pressed={slot === time} onClick={() => setTime(slot)}>
                {slot}
                {taken ? <span className="slot-busy-label">{taken.split(" ")[0]}</span> : null}
              </button>
            );
          })}
        </div>

        <label className="modal-field">
          <span>Nombre</span>
          <input type="text" value={name} maxLength={120} placeholder="Ej: Pablo" onChange={(event) => setName(event.target.value)} disabled={isSaving} />
        </label>
        {services.length > 0 ? (
          <label className="modal-field">
            <span>Servicio (opcional)</span>
            <select value={serviceId} onChange={(event) => setServiceId(event.target.value)} disabled={isSaving}>
              <option value="">Sin elegir</option>
              {services.map((service) => (
                <option key={service.id} value={service.id}>
                  {service.group}: {service.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="modal-field">
          <span>Celular (opcional)</span>
          <input type="tel" value={phone} maxLength={40} placeholder="099123456" onChange={(event) => setPhone(event.target.value)} disabled={isSaving} />
        </label>

        {errorMessage ? <p className="modal-error">{errorMessage}</p> : null}

        <div className="modal-actions">
          <button type="button" className="ghost-button" onClick={onClose} disabled={isSaving}>
            Cancelar
          </button>
          <button type="submit" className="primary-button" disabled={!canSave}>
            {isSaving ? "Agendando…" : time ? `Agendar ${time}` : "Elegí un horario"}
          </button>
        </div>
      </form>
    </div>
  );
}
