import { defineAction } from "intellij-svelte/entrypoints";
import { setStatusBarMessage, withProgress } from "intellij-svelte/ide";

const STEPS = 20;
const STEP_MS = 150;

function pause(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, STEP_MS);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
}

// A progress in the status bar with a Cancel button: Cancel aborts progress.signal, as it would a fetch
export const action = defineAction({
  text: "__MSG_syncTodos__",
  description: "Pretends to sync the todos, to show a progress",
  group: "todo",
  async run() {
    try {
      await withProgress(
        {
          title: "Syncing todos",
          isCancellable: true,
          notify: "Todos are in sync"
        },
        async progress => {
          for (let step = 1; step <= STEPS; step++) {
            await pause(progress.signal);
            progress.report({
              value: step / STEPS,
              message: `Step ${step} of ${STEPS}`
            });
          }
        }
      );
    } catch (error) {
      const isCancelled = error instanceof DOMException && error.name === "AbortError";
      if (!isCancelled) {
        throw error;
      }

      await setStatusBarMessage("Sync cancelled");
    }
  }
});
