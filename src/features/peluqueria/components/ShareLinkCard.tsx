import { useState } from "react";
import { recordOwnerEvent } from "../peluqueria.client";
import salonPages from "../salonPages.json";

// Link que el dueño le manda a sus clientes para que reserven. Se arma con la
// direccion real de la app + el codigo de su local, y se puede copiar o
// mandar directo por WhatsApp.
export function ShareLinkCard({ token, slug, salonName }: { token: string; slug: string; salonName: string }) {
  const [copied, setCopied] = useState(false);
  // Si el local tiene pagina propia (con su logo al compartir), se da esa.
  const hasOwnPage = Object.prototype.hasOwnProperty.call(salonPages, slug);
  const link = `${window.location.origin}${import.meta.env.BASE_URL}${hasOwnPage ? `${slug}/` : `#/${slug}`}`;
  // Locales con saludo propio (salonPages.json): el mensaje de WhatsApp lo usa.
  const page = (salonPages as Record<string, { title?: string }>)[slug];
  const message = page?.title ? `${page.title}\n\n¿Te gustaría reservar un turno?\n\nTocá la imagen de abajo para reservar 👇\n${link}` : `Reservá tu turno en ${salonName} desde acá: ${link}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;

  async function copyLink() {
    recordOwnerEvent(token, "copy_link");
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // Sin permiso de portapapeles: se selecciona el texto para copiarlo a mano.
      const range = document.createRange();
      const node = document.getElementById("share-link-text");
      if (node) {
        range.selectNodeContents(node);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      return;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  }

  return (
    <section className="share-card">
      <strong>Link para tus clientes</strong>
      <p className="share-hint">Mandáselo por WhatsApp o ponelo en tu Instagram: ahí reservan solos. En un estado de WhatsApp el texto del link no se toca: tus clientes tienen que tocar la imagen (el logo).</p>
      <code id="share-link-text" className="share-link">
        {link}
      </code>
      <div className="share-actions">
        <button type="button" className="settings-btn" onClick={() => void copyLink()}>
          {copied ? "¡Copiado!" : "Copiar link"}
        </button>
        <a
          className="settings-btn settings-btn-primary share-wa"
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => recordOwnerEvent(token, "share_whatsapp")}
        >
          Mandar por WhatsApp
        </a>
      </div>
    </section>
  );
}
