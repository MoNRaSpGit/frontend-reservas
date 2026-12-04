import { useState } from "react";
import { cancelClientReservation, PeluqueriaTurnGoneError } from "../peluqueria.client";
import { isSlotInThePast, MONTH_LABELS, WEEKDAY_LABELS } from "../peluqueria.shared";

// "Mis turnos" (04/12/2026): la clienta cancela SU turno desde el mismo
// celular con el que reservo. Al reservar, el servidor da una llave y queda
// guardada aca (por local). Sin cuenta y sin "poné tu celular": nadie puede
// cancelar turnos ajenos.
export type MyTurn = { id: number; token: string; date: string; time: string; worker: string; service?: string };

const keyFor = (slug: string) => `reservas.myTurns.${slug}`;

export function loadMyTurns(slug: string): MyTurn[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(keyFor(slug)) ?? "[]") as MyTurn[];
    return Array.isArray(list) ? list.filter((turn) => !isSlotInThePast(turn.date, turn.time)) : [];
  } catch {
    return [];
  }
}

function saveMyTurns(slug: string, turns: MyTurn[]) {
  try {
    window.localStorage.setItem(keyFor(slug), JSON.stringify(turns.slice(-20)));
  } catch {
    // sin lugar en el celular: no se guarda y listo
  }
}

export function addMyTurn(slug: string, turn: MyTurn) {
  saveMyTurns(slug, [...loadMyTurns(slug).filter((item) => item.id !== turn.id), turn]);
}

function turnLabel(turn: MyTurn) {
  const [year, month, day] = turn.date.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return `${WEEKDAY_LABELS[date.getDay()]} ${day} de ${MONTH_LABELS[date.getMonth()]} · ${turn.time}`;
}

type Props = { slug: string; version: number; onCancelled: (message: string) => void };

export function MyTurns({ slug, version, onCancelled }: Props) {
  // version cambia cuando reserva o cancela: vuelve a leer lo guardado.
  const [, force] = useState(0);
  const turns = loadMyTurns(slug).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  const [asking, setAsking] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  void version;

  if (turns.length === 0) return null;

  async function cancel(turn: MyTurn) {
    setSending(true);
    setError(null);
    try {
      await cancelClientReservation(slug, turn.id, turn.token);
      saveMyTurns(slug, loadMyTurns(slug).filter((item) => item.id !== turn.id));
      setAsking(null);
      onCancelled(`Cancelaste tu turno del ${turnLabel(turn)}. El horario quedó libre.`);
    } catch (err) {
      if (err instanceof PeluqueriaTurnGoneError) {
        saveMyTurns(slug, loadMyTurns(slug).filter((item) => item.id !== turn.id));
        setAsking(null);
        onCancelled("Ese turno ya no estaba: lo canceló el local.");
      } else {
        setError(err instanceof Error ? err.message : "No se pudo cancelar. Probá de nuevo.");
      }
    } finally {
      setSending(false);
      force((n) => n + 1);
    }
  }

  return (
    <section className="my-turns" aria-label="Mis turnos">
      <h2>Mis turnos</h2>
      <ul>
        {turns.map((turn) => (
          <li key={turn.id}>
            <div className="my-turn-text">
              <strong>{turnLabel(turn)}</strong>
              <span>
                con {turn.worker}
                {turn.service ? ` · ${turn.service}` : ""}
              </span>
            </div>
            {asking === turn.id ? (
              <div className="my-turn-ask">
                <span>¿Cancelar este turno?</span>
                <button type="button" className="my-turn-yes" disabled={sending} onClick={() => void cancel(turn)}>
                  {sending ? "Cancelando…" : "Sí, cancelar"}
                </button>
                <button type="button" className="my-turn-no" disabled={sending} onClick={() => setAsking(null)}>
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="my-turn-cancel"
                onClick={() => {
                  setError(null);
                  setAsking(turn.id);
                }}
              >
                ✕ Cancelar
              </button>
            )}
          </li>
        ))}
      </ul>
      {error ? <p className="modal-error">{error}</p> : null}
      <p className="my-turns-hint">¿Reservaste desde otro celular? Para cancelar, escribile al local.</p>
    </section>
  );
}
