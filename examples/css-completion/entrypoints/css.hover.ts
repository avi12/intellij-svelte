import { declarationProblem } from "intellij-svelte/css";
import { defineHover } from "intellij-svelte/entrypoints";

import { contextAt, ContextKind } from "./shared/css-context.ts";
import { propertyDocs, propertyNamed, pseudoDocs, tagDocs } from "./shared/css-docs.ts";
import { declarationsOf } from "./shared/css-scan.ts";

const WORD = /[\w-]+/gu;
const SELECTOR_PART = /(?<colons>:{0,2})(?<name>[\w-]+)/gu;
const PART_COLONS = 2;

function lineAround({ text, offset }: { text: string; offset: number }) {
  const start = text.lastIndexOf("\n", offset - 1) + 1;
  const lineEnd = text.indexOf("\n", offset);
  return {
    start,
    line: text.slice(start, lineEnd === -1 ? text.length : lineEnd)
  };
}

function matchAround({ text, offset, pattern }: { text: string; offset: number; pattern: RegExp }) {
  const { start, line } = lineAround({
    text,
    offset
  });
  for (const match of line.matchAll(pattern)) {
    const from = start + match.index;
    const to = from + match[0].length;
    const isAround = from <= offset && offset <= to;
    if (isAround) {
      return {
        from,
        to,
        groups: match.groups ?? {},
        text: match[0]
      };
    }
  }

  return null;
}

function declarationHover({ text, path, offset }: { text: string; path: string; offset: number }) {
  const declaration = declarationsOf({
    path,
    text
  }).find(({ start, end }) => start <= offset && offset <= end);
  if (!declaration) {
    return null;
  }

  const propertyEnd = declaration.start + declaration.property.length;
  if (offset <= propertyEnd) {
    const problem = declarationProblem({
      property: declaration.property,
      value: declaration.value
    });
    const html =
      propertyDocs(declaration.property) ??
      (problem === null ? null : `<p><b>${declaration.property}</b></p><p>${problem}</p>`);
    return html === null
      ? null
      : {
          start: declaration.start,
          end: propertyEnd,
          html
        };
  }

  const word = matchAround({
    text,
    offset,
    pattern: WORD
  });
  if (!word) {
    return null;
  }

  const problem = declarationProblem({
    property: declaration.property,
    value: declaration.value
  });
  const accepts = propertyNamed(declaration.property)?.accepts;
  const verdict = problem === null ? "The host understands this value." : `Not supported: ${problem}`;
  return {
    start: word.from,
    end: word.to,
    html: `<p><b>${word.text}</b>, a value of <code>${declaration.property}</code></p><p>${verdict}</p>${accepts === undefined ? "" : `<p>Accepts: ${accepts}</p>`}`
  };
}

function selectorHover({ text, path, offset }: { text: string; path: string; offset: number }) {
  const context = contextAt({
    path,
    text,
    offset
  });
  if (context?.kind !== ContextKind.SELECTOR) {
    return null;
  }

  const part = matchAround({
    text,
    offset,
    pattern: SELECTOR_PART
  });
  if (!part) {
    return null;
  }

  const isClassOrId = [".", "#"].includes(text[part.from - 1] ?? "");
  if (isClassOrId) {
    return null;
  }

  const { colons = "", name = "" } = part.groups;
  const isTag = colons === "";
  const html = isTag
    ? tagDocs(name)
    : pseudoDocs({
        name,
        isElement: colons.length === PART_COLONS
      });
  return html === null
    ? null
    : {
        start: part.from,
        end: part.to,
        html
      };
}

export const hover = defineHover({
  filePatterns: ["*.svelte", "*.css"],
  run({ path, text, offset }) {
    return (
      declarationHover({
        text,
        path,
        offset
      }) ??
      selectorHover({
        text,
        path,
        offset
      })
    );
  }
});
