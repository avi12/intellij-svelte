import { defineAction } from "intellij-svelte/entrypoints";

// Written by `intellij-svelte prepare`, `dev` and `build` from `java` in the config
import { Counter, Greeter, WordUtils } from "@/.intellij-svelte/java/index.ts";

export const action = defineAction({
  text: "Greet from Java",
  description: "Calls a Maven library and the plugin's own Kotlin and Java classes",
  async run() {
    const counter = await Counter.new();
    await counter.next();
    const lines = [
      await Greeter.greet("svelte developer"),
      await WordUtils.swapCase("From A Maven Library"),
      `Counted to ${await counter.next()}`
    ];
    new Notification("Java", { body: lines.join("\n") });
  }
});
