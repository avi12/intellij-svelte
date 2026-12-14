import { defineBackground } from "intellij-svelte/entrypoints";

import { runDemo } from "./walk-lines.command/demo.ts";

export default defineBackground(runDemo);
