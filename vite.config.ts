import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** La app publicada solo puede cargar lo suyo. En desarrollo no, porque Vite inserta código en la página. */
const politica: Plugin = {
  name: "politica",
  apply: "build",
  transformIndexHtml: () => [{ tag: "meta", injectTo: "head-prepend", attrs: { "http-equiv": "Content-Security-Policy", content: "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'" } }],
};

// base relativa: el mismo build sirve en la raíz de un dominio o dentro de una carpeta.
export default defineConfig({ base: "./", plugins: [react(), politica] });
