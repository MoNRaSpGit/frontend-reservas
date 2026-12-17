import { useState } from "react";
import { recordOwnerEvent } from "../peluqueria.client";
import salonPages from "../salonPages.json";

// Link que el dueño le manda a sus clientes para que reserven. Se arma con la
// direccion real de la app + el codigo de su local, y se puede copiar o
// mandar directo por WhatsApp.
//
// 17/12/2026 (pedido del usuario): se manda SOLO el link. El saludo ("Hola,
// gracias por comunicarte con ...") sale una sola vez, adentro de la tarjeta que
// arma WhatsApp (logo + titulo + descripcion, ver vite.config.ts y
// salonPages.json). Antes ademas se copiaba un texto aparte y el saludo salia
// repetido.
export function ShareLinkCard({ token, slug }: { token: string; slug: string; salonName?: string }) {
  const [copied, setCopied] = useState(false);
  // Si el local tiene pagina propia (con su logo al compartir), se da esa.
  const hasOwnPage = Object.prototype.hasOwnProperty.call(salonPages, slug);
  const link = `${window.location.origin}${import.meta.env.BASE_URL}${hasOwnPage ? `${slug}/` : `#/${slug}`}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(link)}`;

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
      <p className="share-hint">
        {hasOwnPage
          ? "Pegalo en tu estado o en un chat de WhatsApp: se arma solo una tarjeta con tu logo y el saludo. Tus clientes tienen que tocar esa imagen (en un estado, el texto del link no se toca)."
          : "Mandáselo por WhatsApp o ponelo en tu Instagram: ahí reservan solos."}
      </p>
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
