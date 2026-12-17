import { useState } from "react";
import { recordOwnerEvent } from "../peluqueria.client";
import salonPages from "../salonPages.json";

// Link que el dueño le manda a sus clientes para que reserven. Se arma con la
// direccion real de la app + el codigo de su local, y se puede copiar o
// mandar directo por WhatsApp.
//
// Locales con saludo propio (greeting en salonPages.json): el mensaje es el link
// ARRIBA + el saludo largo + "hacé clic en la imagen de arriba" (17/12/2026). El texto
// DENTRO de la tarjeta que arma WhatsApp es corto y aparte (ver vite.config.ts): en los
// estados el texto del link no se toca, solo la tarjeta con la imagen.
export function ShareLinkCard({ token, slug, salonName }: { token: string; slug: string; salonName: string }) {
  const [copied, setCopied] = useState<"message" | "link" | null>(null);
  // Si el local tiene pagina propia (con su logo al compartir), se da esa.
  const hasOwnPage = Object.prototype.hasOwnProperty.call(salonPages, slug);
  const link = `${window.location.origin}${import.meta.env.BASE_URL}${hasOwnPage ? `${slug}/` : `#/${slug}`}`;
  const page = (salonPages as Record<string, { greeting?: string }>)[slug];
  const hasGreeting = Boolean(page?.greeting);
  const message = hasGreeting
    ? `${link}\n\n${page?.greeting}\n\n¿Te gustaría reservar un turno?\n\nPara reservar, hacé clic en la imagen de arriba ☝️`
    : `Reservá tu turno en ${salonName} desde acá: ${link}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;

  async function copyText(text: string, kind: "message" | "link") {
    recordOwnerEvent(token, "copy_link");
    try {
      await navigator.clipboard.writeText(text);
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
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 2500);
  }

  return (
    <section className="share-card">
      <strong>{hasGreeting ? "Mensaje para tus clientes" : "Link para tus clientes"}</strong>
      <p className="share-hint">
        {hasGreeting
          ? "Copialo y pegalo en tu estado o en un chat de WhatsApp: se arma una tarjeta con tu logo. Tus clientes tienen que tocar esa imagen (en un estado, el texto del link no se toca)."
          : "Mandáselo por WhatsApp o ponelo en tu Instagram: ahí reservan solos. En un estado de WhatsApp el texto del link no se toca: tus clientes tienen que tocar la imagen (el logo)."}
      </p>
      <code id="share-link-text" className={hasGreeting ? "share-link share-message" : "share-link"}>
        {hasGreeting ? message : link}
      </code>
      <div className="share-actions">
        <button type="button" className="settings-btn" onClick={() => void copyText(hasGreeting ? message : link, hasGreeting ? "message" : "link")}>
          {copied === (hasGreeting ? "message" : "link") ? "¡Copiado!" : hasGreeting ? "Copiar mensaje" : "Copiar link"}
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
      {hasGreeting ? (
        <button type="button" className="share-only-link" onClick={() => void copyText(link, "link")}>
          {copied === "link" ? "¡Link copiado!" : "Copiar solo el link (para Instagram)"}
        </button>
      ) : null}
    </section>
  );
}
