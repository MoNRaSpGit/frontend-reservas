import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const packageJson = JSON.parse(readFileSync(resolve(__dirname, "package.json"), "utf8")) as { version?: string };
const frontendVersion = packageJson.version || "0.1.0";

function resolveGitShortSha() {
  try {
    return execSync("git rev-parse --short HEAD", {
      cwd: __dirname,
      stdio: ["ignore", "pipe", "ignore"]
    })
      .toString()
      .trim();
  } catch {
    return "local";
  }
}

// Pagina propia por local (10/12/2026): "<base>/<local>/" es la misma app,
// pero con el nombre y el LOGO del local en la vista previa del link (WhatsApp,
// Instagram), en el icono de la pestaña y al agregarla a la pantalla de inicio.
// Los que leen la vista previa no ejecutan la app ni miran lo que va despues
// del "#", por eso cada local necesita su propio index.html. Locales en
// src/features/peluqueria/salonPages.json.
const salonPages = JSON.parse(readFileSync(resolve(__dirname, "src/features/peluqueria/salonPages.json"), "utf8")) as Record<string, { name: string; logo: string; title?: string; description?: string }>;
const PAGES_ORIGIN = "https://monraspgit.github.io";

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function writeSalonPages(outDir: string, base: string) {
  const shell = readFileSync(resolve(outDir, "index.html"), "utf8");
  for (const [slug, page] of Object.entries(salonPages)) {
    const name = escapeHtml(page.name);
    const logoUrl = `${PAGES_ORIGIN}${base}${page.logo}`;
    const pageUrl = `${PAGES_ORIGIN}${base}${slug}/`;
    // 13/12/2026: cada local puede tener su saludo en la vista previa del link (title/description).
    const title = escapeHtml(page.title ?? `Reservá tu turno · ${page.name}`);
    const description = escapeHtml(page.description ?? "Reservá tu turno online, sin registrarte.");
    const meta = [
      `<meta name="description" content="${description}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:site_name" content="${name}" />`,
      `<meta property="og:title" content="${title}" />`,
      `<meta property="og:description" content="${description}" />`,
      `<meta property="og:url" content="${pageUrl}" />`,
      `<meta property="og:image" content="${logoUrl}" />`,
      `<meta name="twitter:card" content="summary" />`
    ].join("\n    ");
    const html = shell
      .replace(/<title>[^<]*<\/title>/, `<title>Reservá tu turno · ${name}</title>\n    ${meta}`)
      .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" href="${base}${page.logo}" />`)
      .replace(/<link rel="apple-touch-icon"[^>]*>/, `<link rel="apple-touch-icon" href="${base}${page.logo}" />`)
      .replace(/<link rel="manifest"[^>]*>/, `<link rel="manifest" href="${base}${slug}/manifest.webmanifest" />`);
    const manifest = {
      name: page.name,
      short_name: page.name,
      description,
      lang: "es-UY",
      start_url: "./",
      scope: "./",
      display: "standalone",
      background_color: "#0c0b16",
      theme_color: "#0c0b16",
      icons: [{ src: `${base}${page.logo}`, sizes: "any", purpose: "any" }]
    };
    mkdirSync(resolve(outDir, slug), { recursive: true });
    writeFileSync(resolve(outDir, slug, "index.html"), html);
    writeFileSync(resolve(outDir, slug, "manifest.webmanifest"), JSON.stringify(manifest, null, 2));
  }
}

const frontendReleaseSha = process.env.VITE_RELEASE_SHA || process.env.RELEASE_SHA || resolveGitShortSha();
const frontendReleaseCreatedAt = process.env.VITE_RELEASE_CREATED_AT || process.env.RELEASE_CREATED_AT || new Date().toISOString();

export default defineConfig(({ mode }) => {
  const isGithubPagesBuild = mode === "github-pages";
  const appBuildMeta = JSON.stringify(
    {
      version: frontendVersion,
      releaseSha: frontendReleaseSha,
      releaseCreatedAt: frontendReleaseCreatedAt,
      environment: mode
    },
    null,
    2
  );

  return {
    // OJO: si el repo de GitHub Pages termina con otro nombre, ajustar
    // este base (tiene que matchear "https://<usuario>.github.io/<repo>/").
    base: isGithubPagesBuild ? "/frontend-reservas/" : "/",
    plugins: [
      react(),
      {
        // 18/12/2026: la pantalla de apertura de index.html muestra el logo del LOCAL cuando se
        // entra por su link propio (#/<local>/admin): le pasa el mapa local -> logo.
        name: "peluqueria-salon-logos",
        transformIndexHtml() {
          const base = isGithubPagesBuild ? "/frontend-reservas/" : "/";
          const logos = Object.fromEntries(Object.entries(salonPages).map(([slug, page]) => [slug, `${base}${page.logo}`]));
          return [{ tag: "script", children: `window.__SALON_LOGOS__=${JSON.stringify(logos)};`, injectTo: "head-prepend" as const }];
        }
      },
      {
        name: "peluqueria-salon-pages",
        apply: "build",
        closeBundle() {
          writeSalonPages(resolve(__dirname, "dist"), isGithubPagesBuild ? "/frontend-reservas/" : "/");
        }
      },
      {
        name: "peluqueria-app-build-meta",
        configureServer(server) {
          server.middlewares.use("/app-build.json", (_request, response) => {
            response.setHeader("Content-Type", "application/json; charset=utf-8");
            response.setHeader("Cache-Control", "no-store");
            response.end(appBuildMeta);
          });
        },
        generateBundle() {
          this.emitFile({
            type: "asset",
            fileName: "app-build.json",
            source: appBuildMeta
          });
        }
      }
    ],
    define: {
      __APP_VERSION__: JSON.stringify(frontendVersion),
      __APP_RELEASE_SHA__: JSON.stringify(frontendReleaseSha),
      __APP_RELEASE_CREATED_AT__: JSON.stringify(frontendReleaseCreatedAt)
    }
  };
});
