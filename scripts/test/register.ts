import { registerHooks } from "node:module";

import { svelteHooks } from "#src/vite/loader.js";

registerHooks(svelteHooks());
