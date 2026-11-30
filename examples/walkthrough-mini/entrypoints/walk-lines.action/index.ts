import { defineAction } from "intellij-svelte/entrypoints";
import { addHighlighters, mountEmbed, readEditor, scrollTo } from "intellij-svelte/ide";

import StepNote from "./StepNote.svelte";

const LINE_COUNT = 3;

export const action = defineAction({
  text: "Walk Through These Lines",
  description: "Highlights three lines from the caret, scrolls to them and puts a note under them",
  shortcut: "control alt W",
  async run() {
    const editor = await readEditor();
    if (!editor?.path) {
      new Notification("Walkthrough", { body: "Open a file and put the caret in it first" });
      return;
    }

    const { path, line } = editor;
    const endLine = line + LINE_COUNT - 1;
    const marks = await addHighlighters({
      path,
      ranges: [
        {
          startLine: line,
          endLine
        }
      ],
      style: {
        background: "#ffcc0033",
        gutterColor: "#ffcc00"
      }
    });
    await scrollTo({
      path,
      line
    });
    let step = 0;
    const note = await mountEmbed({
      component: StepNote,
      props: {
        text: `Lines ${line + 1} to ${endLine + 1} are the step to read`,
        async onnext() {
          step += 1;
          const nextLine = endLine + step * LINE_COUNT;
          note.update({ text: `Next: the ${LINE_COUNT} lines under line ${nextLine + 1 - LINE_COUNT}` });
          await note.moveTo({ afterLine: nextLine });
        },
        async ondismiss() {
          await Promise.all([marks.remove(), note.dispose()]);
        }
      },
      path,
      afterLine: endLine
    });
  }
});
