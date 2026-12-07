import { defineAction } from "intellij-svelte/entrypoints";
import { Notification } from "intellij-svelte/web-apis";

import { point } from "./greeters.point.ts";

export const action = defineAction({
  text: "Greet Through Other Plugins",
  description: "Asks every plugin that implements the greeter point for a greeting",
  async run() {
    const greeters = await point.extensions();
    const greetings = await Promise.all(greeters.map(greeter => greeter.greet("Svelte")));
    new Notification("Greetings", {
      body: greetings.join(", ") || "No plugin implements com.avi12.greetings.greeter yet"
    });
  }
});
