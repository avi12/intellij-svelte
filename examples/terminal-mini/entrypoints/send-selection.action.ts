import { defineAction } from "intellij-svelte/entrypoints";
import { selectionReference } from "intellij-svelte/ide";
import { terminals } from "intellij-svelte/terminal";

export const action = defineAction({
  text: "Send Selection to Claude",
  description: "Types the selection as a reference into the Claude terminal, for you to finish",
  shortcut: "control alt C",
  enabledWhen: {
    hasSelection: true
  },
  async run() {
    const claude = await terminals.getOrCreate({
      name: "Claude",
      command: "claude"
    });
    await claude.sendText(`${await selectionReference()} `, { shouldExecute: false });
  }
});
