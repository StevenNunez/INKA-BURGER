import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const ruta = (r: string) => fileURLToPath(new URL(r, import.meta.url));

export default defineConfig({
  resolve: { alias: { "@": ruta("./src"), "server-only": ruta("./src/pruebas/vacio.ts") } },
  test: { include: ["src/**/*.test.ts"] },
});
