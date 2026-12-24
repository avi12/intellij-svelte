import { dirname, isAbsolute, resolve } from "node:path";

import { cssDeclarations } from "#src/css/previews/syntax/declarations.js";
import { functionsOf, partsOf } from "#src/css/previews/syntax/split.js";

const CURSOR_PROPERTY = "cursor";
const URL_FUNCTION = "url";
const QUOTED = /^(?<quote>["'])(?<path>[^]*)\k<quote>$/u;
const HOTSPOT = /^\s*(?<hotX>-?[\d.]+)\s+(?<hotY>-?[\d.]+)\s*$/u;
const SCHEME = /^[a-z][a-z\d+.-]+:/iu;
const QUERY = /[?#].*$/u;

/** One `url(...)` of a `cursor` value. */
interface CursorUrl {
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

// One item of the value, when it is a `url()` and the numbers of its hotspot at most; its places are in the item
function urlOf(item: string) {
  const [call] = functionsOf(item);
  const isUrl = call?.name === URL_FUNCTION && call.start === 0;
  if (!isUrl) {
    return undefined;
  }

  const after = item.slice(call.end);
  const { hotX, hotY } = HOTSPOT.exec(after)?.groups ?? {};
  const isUrlAlone = hotX !== undefined || after.trim() === "";
  const written = call.args.trim();
  const path = QUOTED.exec(written)?.groups?.["path"] ?? written;
  return isUrlAlone
    ? {
        path,
        pathStart: item.indexOf(path, item.indexOf("(") + 1),
        hotspot:
          hotX === undefined
            ? undefined
            : {
                x: Number(hotX),
                y: Number(hotY)
              }
      }
    : undefined;
}

/** Every `url()` of every `cursor:` declaration in the style parts of a file, in order. */
export function cursorUrls({ text, path }: { text: string; path: string }) {
  const found: CursorUrl[] = [];
  const cursors = cssDeclarations({
    text,
    path
  }).filter(({ property }) => property === CURSOR_PROPERTY);
  for (const { valueStart, valueEnd } of cursors) {
    const value = text.slice(valueStart, valueEnd);
    const items = partsOf({ text: value });
    const last = items.at(-1)?.text ?? "";
    const fallback = urlOf(last) === undefined ? last : undefined;
    for (const { start, end } of items) {
      const url = urlOf(value.slice(start, end));
      if (url === undefined) {
        continue;
      }

      const pathStart = valueStart + start + url.pathStart;
      found.push({
        start: valueStart + start,
        end: valueStart + end,
        pathStart,
        pathEnd: pathStart + url.path.length,
        path: url.path,
        hotspot: url.hotspot,
        fallback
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
