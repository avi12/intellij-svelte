// The files a stylesheet's `url()` names: a picture or a font of the plugin. A build writes them into the stylesheet as
// `data:` URIs; under `dev` they are read when the stylesheet registers, and again whenever one changes.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { sniffPicture } from "#src/ide/media/picture.js";

// A comment, matched so that what it mentions is left alone, or a `url()` with its address quoted or bare.
const URL_CALL = /(\/\*[\s\S]*?\*\/)|url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]+))\s*\)/gu;
// A scheme (`data:`, `https:`), a fragment or a protocol-relative address: not a file of the plugin.
const NOT_A_FILE = /^(?:[a-z][\w+.-]+:|#|\/\/)/iu;
const FONT_DATA = /url\(\s*"data:font\/(ttf|otf);base64,([^"]*)"\s*\)/gu;
const PUBLIC_FOLDER = "public";
const FONT_CACHE = "intellij-svelte-fonts";

const MIME_TYPES: Readonly<Record<string, string>> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".bmp": "image/bmp",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

/** What each `url()` address of a stylesheet stands for: the address as written, to the file's absolute path. */
export type StylesheetAssets = Readonly<Record<string, string>>;

// The address of a match of `URL_CALL`, none for a comment.
function addressOf(groups: readonly (string | undefined)[]) {
  const [, , double, single, bare] = groups;
  return double || single || bare;
}

/**
 * The files a stylesheet's `url()` calls name: a path beside the stylesheet, or one from `public/` when it starts
 * with `/`, as on the web.
 *
 * @param options - The stylesheet's file, its text and the project folder.
 * @returns The files that exist, and an error for each that does not.
 * @example
 *   const { assets, missing } = stylesheetAssets({ file: "src/app.css", css, root: process.cwd() });
 */
export function stylesheetAssets({ file, css, root }: { file: string; css: string; root: string }) {
  const assets: Record<string, string> = {};
  const missing: string[] = [];
  for (const match of css.matchAll(URL_CALL)) {
    const address = addressOf(match);
    if (address === undefined || NOT_A_FILE.test(address)) {
      continue;
    }

    const [bare = ""] = address.split(/[?#]/u);
    const target = bare.startsWith("/") ? path.join(root, PUBLIC_FOLDER, bare) : path.resolve(path.dirname(file), bare);
    if (existsSync(target)) {
      assets[address] = target.replaceAll("\\", "/");
    } else {
      missing.push(`url(${address}) names no file: put one at ${target.replaceAll("\\", "/")}, or fix the path.`);
    }
  }

  return {
    assets,
    missing
  };
}

function dataUri(file: string) {
  const bytes = readFileSync(file);
  // A picture is what its content says; a font or anything else the sniffer does not know keeps the extension's type
  const type =
    sniffPicture({
      file,
      bytes
    }) ??
    MIME_TYPES[path.extname(file).toLowerCase()] ??
    "application/octet-stream";
  return `data:${type};base64,${bytes.toString("base64")}`;
}

/**
 * The stylesheet with each `url()` that names one of the files written as its `data:` URI.
 *
 * @param options - The stylesheet's text and its files.
 * @returns The text, which needs no file beside it.
 * @example
 *   inlineAssets({ css: 'a { background-image: url("dot.png") }', assets: { "dot.png": "/p/src/dot.png" } });
 */
export function inlineAssets({ css, assets }: { css: string; assets: StylesheetAssets }) {
  return css.replaceAll(URL_CALL, (written: string, ...groups: (string | undefined)[]) => {
    const address = addressOf([written, ...groups]);
    const file = address === undefined ? undefined : assets[address];
    const isReadable = file !== undefined && existsSync(file);
    return isReadable ? `url("${dataUri(file)}")` : written;
  });
}

/**
 * The stylesheet with each font written as a `data:` URI saved to a file and named by its path, which is what the IDE
 * loads a font from; the style of an element then carries a path, not the font.
 *
 * @param options - The stylesheet's text, and where the fonts are saved, each under the hash of its bytes.
 * @returns The text.
 * @example
 *   saveFonts({ css: '@font-face { font-family: x; src: url("data:font/ttf;base64,AAEAAA==") }' });
 */
export function saveFonts({ css, directory = path.join(tmpdir(), FONT_CACHE) }: { css: string; directory?: string }) {
  return css.replaceAll(FONT_DATA, (_written, extension: string, base64: string) => {
    const bytes = Buffer.from(base64, "base64");
    const hash = createHash("sha1").update(bytes).digest("hex");
    const file = path.join(directory, `${hash}.${extension}`);
    if (!existsSync(file)) {
      mkdirSync(directory, {
        recursive: true
      });
      writeFileSync(file, bytes);
    }

    return `url("${file.replaceAll("\\", "/")}")`;
  });
}
