import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import {
  defaultClientConditions,
  defaultServerConditions,
  defineConfig,
} from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

// The host runs the analytics dashboard package from its `src/`, through the
// `source` export condition, so a change to the package shows without a
// rebuild. A published copy has no such condition (its `prepack` strips it).
export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), tsconfigPaths()],
  resolve: { conditions: ["source", ...defaultClientConditions] },
  ssr: { resolve: { conditions: ["source", ...defaultServerConditions] } },
});
