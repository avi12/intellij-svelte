import { registerHooks } from "node:module";

import { ensureAddonBuild } from "#src/native-addon/building/build.js";
import { Addon } from "#src/native-addon/platform.js";
import { svelteHooks } from "#src/vite/loader.js";

registerHooks(svelteHooks());

// The tests style with the Rust engine and build with the Rust toolchain, so both addons have to be built
ensureAddonBuild();
ensureAddonBuild({ addon: Addon.TOOLCHAIN });
