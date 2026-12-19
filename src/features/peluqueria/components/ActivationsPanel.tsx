import { useEffect, useState } from "react";
import { PeluqueriaUnauthorizedError, saveActivations, saveServices } from "../peluqueria.client";
import type { PeluqueriaAdminSettings, PeluqueriaServiceItem } from "../peluqueria.types";

// Activaciones (19/12/2026, pedido explicito): el dueño prende o apaga
//  - el cartel de condiciones (y escribe su texto),
//  - los precios que ven sus clientes (y edita la lista),
//  - "Mis trabajos" (fotos), que tiene un costo extra por mes: antes de activarlo se avisa con cuidado.
// Lo que tiene costo nos llega a nosotros en Movimientos con borde dorado (lo registra el servidor).
const GALLERY_MONTHLY = 100;

type Props = {
  token: string;
  settings: PeluqueriaAdminSettings;
  onSaved: (next: PeluqueriaAdminSettings) => void;
  onUnauthorized: () => void;
};

type Draft = { key: string; id?: string; group: string; name: string; price: string };
const toDrafts = (items: PeluqueriaServiceItem[]): Draft[] =>
  items.map((item, index) => ({ key: `${item.id}-${index}`, id: item.id, group: item.group, name: item.name, price: item.price === null ? "" : String(item.price) }));

export function ActivationsPanel({ token, settings, onSaved, onUnauthorized }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [policyDraft, setPolicyDraft] = useState(settings.policyText ?? "");
  const [askGallery, setAskGallery] = useState<null | "on" | "off">(null);
  const [drafts, setDrafts] = useState<Draft[]>(() => toDrafts(settings.services ?? []));
  const [pricesDirty, setPricesDirty] = useState(false);
  const [newGroup, setNewGroup] = useState("");

  useEffect(() => {
    if (!pricesDirty) setDrafts(toDrafts(settings.services ?? []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.services]);

  async function run(id: string, action: () => Promise<PeluqueriaAdminSettings>, okText: string) {
    if (busy) return;
    setBusy(id);
    setMessage(null);
    try {
      const next = await action();
      onSaved(next);
      setMessage({ kind: "ok", text: okText });
      return next;
    } catch (error) {
      if (error instanceof PeluqueriaUnauthorizedError) onUnauthorized();
      else setMessage({ kind: "error", text: error instanceof Error ? error.message : "No se pudo guardar." });
    } finally {
      setBusy(null);
    }
  }

  const groups = Array.from(new Set(drafts.map((draft) => draft.group.trim()).filter(Boolean)));

  function updateDraft(key: string, changes: Partial<Draft>) {
    setDrafts((current) => current.map((draft) => (draft.key === key ? { ...draft, ...changes } : draft)));
    setPricesDirty(true);
  }

  function addDraft(group: string) {
    const clean = group.trim();
    if (!clean) return;
    setDrafts((current) => [...current, { key: `nuevo-${Date.now()}`, group: clean, name: "", price: "" }]);
    setPricesDirty(true);
    setNewGroup("");
  }

  async function savePrices() {
    const items: PeluqueriaServiceItem[] = [];
    for (const draft of drafts) {
      const name = draft.name.trim();
      if (!name) continue; // renglon vacio: no se guarda
      const priceText = draft.price.replace(/[^\d.,]/g, "").replace(",", ".");
      items.push({ id: draft.id ?? "", group: draft.group.trim(), name, price: priceText === "" ? null : Number(priceText) });
    }
    const next = await run("precios", () => saveServices(token, items), "Lista de precios guardada. Ya la ven tus clientes.");
    if (next) {
      setPricesDirty(false);
      setDrafts(toDrafts(next.services ?? []));
    }
  }

  const galleryOn = Boolean(settings.galleryEnabled);
  const policyOn = Boolean(settings.policyEnabled);
  const pricesOn = settings.showPrices !== false;

  return (
    <div className="activations">
      {message ? <p className={`status-text ${message.kind === "error" ? "status-error" : "settings-ok"}`}>{message.text}</p> : null}

      {/* Cartel de condiciones */}
      <section className="act-card">
        <div className="act-head">
          <div>
            <h3>Cartel de condiciones</h3>
            <p className="settings-hint">Lo ven tus clientes antes de confirmar el turno, con un botón Aceptar.</p>
          </div>
          <button
            type="button"
            className={policyOn ? "act-switch is-on" : "act-switch"}
            aria-pressed={policyOn}
            disabled={busy !== null}
            onClick={() => void run("cartel", () => saveActivations(token, { policyEnabled: !policyOn }), policyOn ? "Cartel desactivado." : "Cartel activado.")}
          >
            {policyOn ? "Activado" : "Desactivado"}
          </button>
        </div>
        <textarea className="act-text" value={policyDraft} maxLength={400} rows={3} onChange={(event) => setPolicyDraft(event.target.value)} />
        <button
          type="button"
          className="settings-btn settings-btn-primary"
          disabled={busy !== null || !policyDraft.trim() || policyDraft.trim() === (settings.policyText ?? "").trim()}
          onClick={() => void run("texto", () => saveActivations(token, { policyText: policyDraft.trim() }), "Texto del cartel guardado.")}
        >
          Guardar texto
        </button>
      </section>

      {/* Precios */}
      <section className="act-card">
        <div className="act-head">
          <div>
            <h3>Precios</h3>
            <p className="settings-hint">{pricesOn ? "Tus clientes ven los precios." : "Tus clientes ven los servicios, pero sin precio."}</p>
          </div>
          <button
            type="button"
            className={pricesOn ? "act-switch is-on" : "act-switch"}
            aria-pressed={pricesOn}
            disabled={busy !== null}
            onClick={() => void run("verprecios", () => saveActivations(token, { showPrices: !pricesOn }), pricesOn ? "Precios ocultos." : "Precios visibles.")}
          >
            {pricesOn ? "Visibles" : "Ocultos"}
          </button>
        </div>
        {groups.length === 0 ? <p className="settings-hint">Todavía no tenés lista de precios. Escribí un grupo (ej: Cortes) y agregá servicios.</p> : null}
        {groups.map((group) => (
          <div key={group} className="act-group">
            <strong>{group}</strong>
            {drafts
              .filter((draft) => draft.group.trim() === group)
              .map((draft) => (
                <div key={draft.key} className="act-row">
                  <input value={draft.name} maxLength={60} placeholder="Servicio" onChange={(event) => updateDraft(draft.key, { name: event.target.value })} />
                  <input
                    className="act-price"
                    value={draft.price}
                    inputMode="decimal"
                    placeholder="$"
                    onChange={(event) => updateDraft(draft.key, { price: event.target.value.replace(/[^\d.,]/g, "") })}
                  />
                  <button
                    type="button"
                    className="settings-btn"
                    aria-label={`Quitar ${draft.name || "servicio"}`}
                    onClick={() => {
                      setDrafts((current) => current.filter((item) => item.key !== draft.key));
                      setPricesDirty(true);
                    }}
                  >
                    ✕
                  </button>
                </div>
              ))}
            <button type="button" className="settings-link" onClick={() => addDraft(group)}>
              + Agregar en {group}
            </button>
          </div>
        ))}
        <div className="act-row">
          <input value={newGroup} maxLength={40} placeholder="Grupo nuevo (ej: Cortes, Manos)" onChange={(event) => setNewGroup(event.target.value)} />
          <button type="button" className="settings-btn" disabled={!newGroup.trim()} onClick={() => addDraft(newGroup)}>
            Agregar grupo
          </button>
        </div>
        <button type="button" className="settings-btn settings-btn-primary" disabled={busy !== null || !pricesDirty} onClick={() => void savePrices()}>
          {busy === "precios" ? "Guardando..." : "Guardar precios"}
        </button>
      </section>

      {/* Mis trabajos (con costo) */}
      <section className={galleryOn ? "act-card act-card-paid is-on" : "act-card act-card-paid"}>
        <div className="act-head">
          <div>
            <h3>Mis trabajos</h3>
            <p className="settings-hint">Una pestaña con fotos de tus trabajos para tus clientes. Costo extra: ${GALLERY_MONTHLY} por mes.</p>
          </div>
          <button type="button" className={galleryOn ? "act-switch is-on" : "act-switch"} aria-pressed={galleryOn} disabled={busy !== null} onClick={() => setAskGallery(galleryOn ? "off" : "on")}>
            {galleryOn ? "Activado" : "Desactivado"}
          </button>
        </div>
      </section>

      {askGallery ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setAskGallery(null)}>
          <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="gallery-cost-title" onClick={(event) => event.stopPropagation()}>
            <h2 id="gallery-cost-title">{askGallery === "on" ? "Activar Mis trabajos" : "Desactivar Mis trabajos"}</h2>
            <p className="policy-text">
              {askGallery === "on"
                ? `Este servicio tiene un costo de $${GALLERY_MONTHLY} más por mes, que se suma a tu cuota. ¿Querés activarlo?`
                : `Tus clientes dejan de ver tus fotos y se deja de cobrar el extra de $${GALLERY_MONTHLY} por mes. Las fotos no se borran.`}
            </p>
            <div className="modal-actions">
              <button type="button" className="ghost-button" onClick={() => setAskGallery(null)}>
                Ahora no
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={busy !== null}
                onClick={() => {
                  const turnOn = askGallery === "on";
                  setAskGallery(null);
                  void run("galeria", () => saveActivations(token, { galleryEnabled: turnOn }), turnOn ? "Mis trabajos activado. Ya podés subir fotos." : "Mis trabajos desactivado.");
                }}
              >
                {askGallery === "on" ? "Acepto, activar" : "Desactivar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
