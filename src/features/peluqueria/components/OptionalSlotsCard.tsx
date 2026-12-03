import { useState } from "react";
import { PeluqueriaUnauthorizedError, setOptionalOpen } from "../peluqueria.client";
import type { PeluqueriaSalon } from "../peluqueria.types";

function addMinutes(time: string, minutes: number): string {
  const [hour, minute] = time.split(":").map(Number);
  const total = hour * 60 + minute + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function hourLabel(time: string): string {
  const [hour, minute] = time.split(":").map(Number);
  return minute === 0 ? String(hour) : `${hour}:${String(minute).padStart(2, "0")}`;
}

// Turno "activable" (03/12/2026, pedido de Lalita): UN solo boton que abre o
// cierra ese horario para todos los dias. Por defecto esta cerrado (para las
// clientas aparece ocupado).
export function OptionalSlotsCard({ salon, token, onUnauthorized }: { salon: PeluqueriaSalon; token: string; onUnauthorized: () => void }) {
  const optionalTimes = salon.schedule.optionalTimes ?? [];
  const [open, setOpen] = useState(salon.schedule.optionalOpen === true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (optionalTimes.length === 0) return null;
  const label = optionalTimes.map((time) => `${hourLabel(time)} a ${hourLabel(addMinutes(time, salon.schedule.slotMinutes))}`).join(" y ");

  async function toggle() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await setOptionalOpen(token, !open);
      setOpen(!open);
    } catch (reason) {
      if (reason instanceof PeluqueriaUnauthorizedError) onUnauthorized();
      else setError(reason instanceof Error ? reason.message : "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={open ? "optional-slots-card optional-slots-card-open" : "optional-slots-card"}>
      <div className="optional-slots-row">
        <div>
          <h3>Turno de {label}</h3>
          <p className="hint">{open ? "Abierto: tus clientas lo pueden reservar." : "Cerrado: a tus clientas les aparece ocupado."}</p>
        </div>
        <button type="button" className={open ? "optional-slot optional-slot-open" : "optional-slot optional-slot-closed"} disabled={saving} onClick={() => void toggle()}>
          {saving ? "..." : open ? "Cerrar" : "Abrir"}
        </button>
      </div>
      {error ? <p className="status-text status-error">{error}</p> : null}
    </section>
  );
}
