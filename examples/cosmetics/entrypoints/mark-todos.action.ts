import { defineAction } from "intellij-svelte/entrypoints";
import { LineStatus } from "intellij-svelte/enums";
import { addHighlighters } from "intellij-svelte/ide";
// The global Notification is the browser's type; this one also types `actions`.
import { Notification } from "intellij-svelte/web-apis";

export const action = defineAction({
  text: "Mark TODO Lines",
  icon: "AllIcons.General.Note",
  async run({ path }) {
    if (!path) {
      return;
    }

    await addHighlighters({
      path,
      ranges: [
        {
          startLine: 0,
          endLine: 0
        }
      ],
      style: {
        lineStatus: LineStatus.MODIFIED,
        gutterIcon: "AllIcons.General.Warning",
        tooltip: "A line to look at",
        onClick({ line }) {
          const note = new Notification("Line marked", {
            body: `Pressed the icon at line ${line + 1}`,
            icon: "AllIcons.General.Information",
            requireInteraction: true,
            actions: [
              {
                action: "dismiss",
                title: "Dismiss"
              }
            ]
          });
          note.onclick = () => note.close();
        }
      }
    });
  }
});
