import { defineBackground } from "intellij-svelte/entrypoints";

import { runDemo } from "./walk-lines.action/demo.ts";

export const background = defineBackground(runDemo);
