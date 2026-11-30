import { bridge } from "intellij-svelte/bridge";
import { FileEditorManagerListener } from "intellij-svelte/bridge/types";
import { defineBackground } from "intellij-svelte/entrypoints";

export const background = defineBackground(() => {
  // A listener on the IDE's message bus, written in TypeScript: each file the user opens is reported to the plugin
  void bridge.subscribe(FileEditorManagerListener.TOPIC, {
    async fileOpened(_source, file) {
      new Notification("Opened", { body: await file.getPath() });
    }
  });
});
