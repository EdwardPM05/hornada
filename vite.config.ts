import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// base relativa: el mismo build sirve en la raíz de un dominio o dentro de una carpeta.
export default defineConfig({ base: "./", plugins: [react()] });
