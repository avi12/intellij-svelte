import { defineGutterText } from "intellij-svelte/entrypoints";
import { setStatusBarMessage } from "intellij-svelte/ide";

export const gutterText = defineGutterText({
  filePatterns: ["*.md"],
  run({ text }) {
    return text.split("\n").flatMap((line, index) =>
      line.startsWith("#")
        ? [
            {
              line: index,
              text: `h${line.search(/[^#]/u)}`,
              tooltip: "Heading level",
              isBold: true,
              onClick: () => setStatusBarMessage(`Heading on line ${index + 1}`),
              menu: [
                {
                  title: "Show the line",
                  onClick: () => setStatusBarMessage(line)
                }
              ]
            }
          ]
        : []
    );
  }
});
