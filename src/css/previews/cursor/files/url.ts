import { dirname, isAbsolute, resolve } from "node:path";

import { isInStyle } from "#src/css/previews/context.js";

const CURSOR_PROPERTY = /(?<![\w-])cursor\s*:/giu;
const URL_ITEM =
  /^\s*url\(\s*(?:"(?<double>[^"]*)"|'(?<single>[^']*)'|(?<bare>[^)\s]*))\s*\)\s*(?:(?<hotX>-?[\d.]+)\s+(?<hotY>-?[\d.]+))?\s*$/iu;
const SCHEME = /^[a-z][a-z\d+.-]+:/iu;
const QUERY = /[?#].*$/u;
const ESCAPED_CHARACTERS: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;"
};

/** One `url(...)` of a `cursor` value. */
export interface CursorUrl {
  /** The `url(` to the `)`, with the hotspot numbers after it when there are some. */
  start: number;
  end: number;
  /** Where the path itself is, without quotes. */
  pathStart: number;
  pathEnd: number;
  path: string;
  hotspot:
    | {
        x: number;
        y: number;
      }
    | undefined;
  /** The keyword that ends the value, as the browser's fallback. */
  fallback: string | undefined;
}

/** Text safe to put in hover HTML. */
export function escapeHtml(text: string) {
  return text.replaceAll(/[&<>"]/gu, character => ESCAPED_CHARACTERS[character] ?? character);
}

const OPEN = "(";
const CLOSE = ")";
const END_CHARACTERS = new Set([";", "}", '"', "'"]);

function depthChange(character: string | undefined) {
  if (character === OPEN) {
    return 1;
  }

  return character === CLOSE ? -1 : 0;
}

function valueEnd({ text, from }: { text: string; from: number }) {
  let depth = 0;
  for (let index = from; index < text.length; index++) {
    const character = text[index] ?? "";
    depth += depthChange(character);
    const isEnd = depth <= 0 && END_CHARACTERS.has(character);
    const isOver = isEnd || depth < 0;
    if (isOver) {
      return index;
    }
  }
  return text.length;
}

function itemsOf(value: string) {
  const items: {
    text: string;
    start: number;
  }[] = [];
  let depth = 0;
  let start = 0;
  for (const [index, character] of Array.from(value).entries()) {
    depth += depthChange(character);

    if (character === "," && depth === 0) {
      items.push({
        text: value.slice(start, index),
        start
      });
      start = index + 1;
    }
  }
  items.push({
    text: value.slice(start),
    start
  });
  return items;
}

/** Every `url()` of every `cursor:` declaration in the style parts of a file, in order. */
export function cursorUrls({ text, path }: { text: string; path: string }) {
  const found: CursorUrl[] = [];
  for (const declaration of text.matchAll(CURSOR_PROPERTY)) {
    const valueStart = declaration.index + declaration[0].length;
    const isStyle = isInStyle({
      before: text.slice(0, valueStart),
      path
    });
    if (!isStyle) {
      continue;
    }

    const value = text.slice(
      valueStart,
      valueEnd({
        text,
        from: valueStart
      })
    );
    const items = itemsOf(value);
    const fallback = items.at(-1)?.text.trim();
    for (const { text: item, start } of items) {
      const { groups } = URL_ITEM.exec(item) ?? {};
      if (groups === undefined) {
        continue;
      }

      const itemStart = valueStart + start + (item.length - item.trimStart().length);
      const itemEnd = valueStart + start + item.trimEnd().length;
      const written = groups["double"] ?? groups["single"] ?? groups["bare"] ?? "";
      const pathStart = valueStart + start + item.indexOf(written, item.indexOf("("));
      found.push({
        start: itemStart,
        end: itemEnd,
        pathStart,
        pathEnd: pathStart + written.length,
        path: written,
        hotspot:
          groups["hotX"] === undefined
            ? undefined
            : {
                x: Number(groups["hotX"]),
                y: Number(groups["hotY"])
              },
        fallback: fallback !== undefined && !URL_ITEM.test(fallback) ? fallback : undefined
      });
    }
  }
  return found;
}

/** The absolute path a `url()` names, relative to the file it is written in; undefined for a web address or a data URI. */
export function cursorFilePath({ url, from }: { url: string; from: string }) {
  const path = url.replace(QUERY, "");
  const isLocal = path !== "" && (!SCHEME.test(path) || /^[a-z]:[/\\]/iu.test(path));
  if (!isLocal) {
    return undefined;
  }

  return isAbsolute(path) ? path : resolve(dirname(from), path);
}
