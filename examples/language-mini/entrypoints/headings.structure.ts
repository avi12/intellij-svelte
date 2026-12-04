import { defineStructure } from "intellij-svelte/entrypoints";
import type { DocumentSymbol } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

const HEADING = /^(?<marks>#{1,6}) +(?<title>.+)$/mu;

/** Every Markdown heading of a text: its title, its depth and where its line starts. */
export function headingsOf(text: string) {
  return matchRanges({
    text,
    pattern: HEADING
  }).map(({ start, groups }) => ({
    name: String(groups["title"]).trim(),
    level: String(groups["marks"]).length,
    start
  }));
}

type Heading = ReturnType<typeof headingsOf>[number];

function nest({ headings, end }: { headings: readonly Heading[]; end: number }) {
  const sections: DocumentSymbol[] = [];
  let rest = headings;
  while (rest[0] !== undefined) {
    const [first, ...following] = rest;
    const next = following.findIndex(({ level }) => level <= first.level);
    const own = next === -1 ? following : following.slice(0, next);
    rest = next === -1 ? [] : following.slice(next);
    const ownEnd = rest[0]?.start ?? end;
    sections.push({
      name: first.name,
      start: first.start,
      end: ownEnd,
      children: nest({
        headings: own,
        end: ownEnd
      })
    });
  }

  return sections;
}

export const structure = defineStructure({
  filePatterns: ["*.md"],
  languages: ["Markdown", "TEXT"],
  // The headings as a tree: each section holds the deeper ones that follow it
  run: ({ text }) =>
    nest({
      headings: headingsOf(text),
      end: text.length
    })
});
