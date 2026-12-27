import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import {
  defaultClientConditions,
  defaultServerConditions,
  defineConfig,
} from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

// The host runs the analytics dashboard package from its `src/` (ADR 0012).
export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), tsconfigPaths()],
  resolve: { conditions: ["source", ...defaultClientConditions] },
  ssr: { resolve: { conditions: ["source", ...defaultServerConditions] } },
  // Running from source, the package's own dependencies are found only when a
  // page first imports them, and the re-bundle then loads a second React.
  optimizeDeps: { include: ["zustand", "zustand/vanilla"] },
});
