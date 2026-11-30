import { declarationWarning } from "intellij-svelte/css";
import { defineDiagnostics } from "intellij-svelte/entrypoints";
import { readProjectInfo } from "intellij-svelte/ide";

import { warningFileName } from "./shared/css-docs.ts";
import { declarationsOf } from "./shared/css-scan.ts";

const LINE_BREAK = "\n";

// The edit that removes a declaration: its line too when it was the only thing on it.
function removalOf({ text, start, closeEnd }: { text: string; start: number; closeEnd: number }) {
  const lineStart = text.lastIndexOf(LINE_BREAK, start - 1) + 1;
  const nextBreak = text.indexOf(LINE_BREAK, closeEnd);
  const lineEnd = nextBreak === -1 ? text.length : nextBreak;
  const isAlone = text.slice(lineStart, start).trim() === "" && text.slice(closeEnd, lineEnd).trim() === "";
  if (isAlone) {
    return {
      start: lineStart,
      end: Math.min(lineEnd + 1, text.length),
      text: ""
    };
  }

  return {
    start,
    end: closeEnd,
    text: ""
  };
}

export const diagnostics = defineDiagnostics({
  filePatterns: ["*.svelte", "*.css"],
  displayName: "A CSS property or value the engine does not support",
  description:
    "Reports the declarations the build warns about: a property or a value the host cannot use, with the same message",
  async run({ path, text }) {
    const info = await readProjectInfo().catch(() => undefined);
    const file = warningFileName({
      file: path,
      base: info?.basePath ?? undefined
    });
    return declarationsOf({
      path,
      text
    }).flatMap(declaration => {
      const message = declarationWarning({
        file,
        selector: declaration.selector,
        property: declaration.property,
        value: declaration.value
      });
      if (message === null) {
        return [];
      }

      return [
        {
          start: declaration.start,
          end: declaration.end,
          message,
          fixes: [
            {
              title: `Remove ${declaration.property}`,
              edits: [
                removalOf({
                  text,
                  start: declaration.start,
                  closeEnd: declaration.closeEnd
                })
              ]
            }
          ]
        }
      ];
    });
  }
});
