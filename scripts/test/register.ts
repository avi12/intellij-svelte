import { registerHooks } from "node:module";

import { ensureAddonBuild } from "#src/native-addon/build.js";
import { svelteHooks } from "#src/vite/loader.js";

registerHooks(svelteHooks());

// The tests style with the Rust engine, so the addon has to be built
ensureAddonBuild();
