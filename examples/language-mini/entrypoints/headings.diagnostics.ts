import { defineDiagnostics } from "intellij-svelte/entrypoints";
import type { Diagnostic } from "intellij-svelte/entrypoints";
import { DiagnosticTag } from "intellij-svelte/enums";
import { openFile, readDocument } from "intellij-svelte/ide";
import { matchRanges } from "intellij-svelte/language";

const HEADING = /^#{1,6} (?<title>.+)$/mu;
const IDEAS = "ideas.md";
const SUFFIX = " (2)";

/** The path of `ideas.md` beside a note. */
function ideasBeside(path: string) {
  return path.replace(/[^/]+$/u, IDEAS);
}

/**
 * A heading that repeats an earlier one: links reach only the first, so it is drawn as unused, with a link to the
 * first in its tooltip. Its fixes rename it (and select the new words) or move it into `ideas.md` (two files, one
 * undo) and open that file.
 */
export const diagnostics = defineDiagnostics({
  filePatterns: ["*.md"],
  displayName: "A heading repeats an earlier one",
  async run({ text, path }) {
    const ideas = ideasBeside(path);
    const ideasText = path === ideas ? undefined : (await readDocument(ideas))?.text;
    const firstOf = new Map<string, number>();
    const problems: Diagnostic[] = [];
    for (const { start, end, groups } of matchRanges({
      text,
      pattern: HEADING
    })) {
      const title = groups["title"] ?? "";
      const first = firstOf.get(title);
      if (first === undefined) {
        firstOf.set(title, start);
        continue;
      }

      problems.push({
        start,
        end,
        message: `"${title}" is already a heading`,
        tags: [DiagnosticTag.UNUSED],
        related: [
          {
            start: first,
            end: first + title.length,
            message: "the first heading of that name"
          }
        ],
        fixes: [
          {
            title: "Rename the heading",
            edits: [
              {
                start: end,
                end,
                text: SUFFIX
              }
            ],
            selection: {
              start: end,
              end: end + SUFFIX.length
            }
          },
          ...(ideasText === undefined
            ? []
            : [
                {
                  title: `Move it to ${IDEAS}`,
                  edits: [
                    {
                      start,
                      end: Math.min(end + 1, text.length),
                      text: ""
                    },
                    {
                      path: ideas,
                      start: ideasText.length,
                      end: ideasText.length,
                      text: `\n${text.slice(start, end)}\n`
                    }
                  ],
                  command: () => openFile({ path: ideas })
                }
              ])
        ]
      });
    }

    return problems;
  }
});
