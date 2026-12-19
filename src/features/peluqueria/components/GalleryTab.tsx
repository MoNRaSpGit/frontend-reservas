import { useEffect, useRef, useState } from "react";
import { addGalleryPhoto, deleteGalleryPhoto, fetchAdminSettings, PeluqueriaUnauthorizedError } from "../peluqueria.client";
import { resizePhotoFile } from "../peluqueria.imageResize";
import type { PeluqueriaAdminSettings } from "../peluqueria.types";

// "Mis trabajos" para la clienta (18/12/2026): solo las fotos, tocar una la agranda.
export function GalleryView({ photos, onBook }: { photos: string[]; onBook: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="gallery-view">
      <div className="gallery-grid">
        {photos.map((url) => (
          <button key={url} type="button" className="gallery-thumb" onClick={() => setOpen(url)} aria-label="Ver foto">
            <img src={url} alt="Trabajo realizado" loading="lazy" />
          </button>
        ))}
      </div>
      <button type="button" className="primary-button prices-book" onClick={onBook}>
        Reservar turno
      </button>
      {open ? (
        <div className="gallery-lightbox" role="presentation" onClick={() => setOpen(null)}>
          <img src={open} alt="Trabajo realizado" />
          <button type="button" className="gallery-lightbox-close" aria-label="Cerrar">
            ✕
          </button>
        </div>
      ) : null}
    </div>
  );
}

// Carga las fotos de la dueña y muestra el panel.
export function GalleryAdmin({ token, onUnauthorized }: { token: string; onUnauthorized: () => void }) {
  const [settings, setSettings] = useState<PeluqueriaAdminSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    fetchAdminSettings(token)
      .then(setSettings)
      .catch((e) => (e instanceof PeluqueriaUnauthorizedError ? onUnauthorized() : setError("No se pudieron cargar las fotos.")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  if (error) return <p className="status-text">{error}</p>;
  if (!settings) return <p className="status-text">Cargando...</p>;
  return <GalleryManager token={token} settings={settings} onChange={setSettings} onUnauthorized={onUnauthorized} />;
}

// Panel de la dueña: subir fotos de sus trabajos y borrarlas.
export function GalleryManager({ token, settings, onChange, onUnauthorized }: { token: string; settings: PeluqueriaAdminSettings; onChange: (next: PeluqueriaAdminSettings) => void; onUnauthorized: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run(action: () => Promise<PeluqueriaAdminSettings>, okText: string) {
    setBusy(true);
    setMessage(null);
    try {
      onChange(await action());
      setMessage(okText);
    } catch (error) {
      if (error instanceof PeluqueriaUnauthorizedError) return onUnauthorized();
      setMessage(error instanceof Error ? error.message : "No se pudo. Probá de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  async function handleFiles(files: FileList | null) {
    const list = files ? Array.from(files) : [];
    if (inputRef.current) inputRef.current.value = "";
    for (const file of list) {
      if (!file.type.startsWith("image/")) {
        setMessage("Elegí una foto (imagen).");
        continue;
      }
      await run(async () => addGalleryPhoto(token, await resizePhotoFile(file)), "✔ Foto subida.");
    }
  }

  return (
    <section className="gallery-manager">
      <p className="gallery-help">Subí fotos de tus trabajos. Las ven tus clientas en la pestaña “Mis trabajos” de tu link.</p>
      <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={(event) => void handleFiles(event.target.files)} />
      <button type="button" className="primary-button" disabled={busy} onClick={() => inputRef.current?.click()}>
        {busy ? "Subiendo…" : "📷 Agregar fotos"}
      </button>
      {message ? <p className="gallery-message">{message}</p> : null}
      {settings.gallery.length === 0 ? <p className="status-text">Todavía no subiste fotos.</p> : null}
      <div className="gallery-grid">
        {settings.gallery.map((photo) => (
          <div key={photo.id} className="gallery-thumb gallery-thumb-admin">
            <img src={photo.url} alt="Trabajo" loading="lazy" />
            <button
              type="button"
              className="gallery-delete"
              disabled={busy}
              onClick={() => {
                if (window.confirm("¿Borrar esta foto?")) void run(() => deleteGalleryPhoto(token, photo.id), "✔ Foto borrada.");
              }}
            >
              Borrar
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
