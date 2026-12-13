import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { installAddon } from "#src/native-addon/current.js";
import { parseAddonExports } from "#src/native-addon/exports.js";
import type { AddonExports } from "#src/native-addon/exports.js";

import { readIconSource } from "./icon-source.ts";

const folder = mkdtempSync(path.join(tmpdir(), "icon-source-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);

const SVG_TEXT = '<svg xmlns="http://www.w3.org/2000/svg"></svg>';
const PNG_HEAD = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Stands in for the Rust sniffer: the two signatures these tests write. */
function sniffMedia(head: Uint8Array) {
  const text = Buffer.from(head).toString("utf8");
  if (text.startsWith("<svg")) {
    return "image/svg+xml";
  }

  return head[0] === PNG_HEAD[0] ? "image/png" : null;
}

function write({ name, content }: { name: string; content: Buffer | string }) {
  const file = path.join(folder, name);
  writeFileSync(file, content);
  return file;
}

function addonWith(sniff: AddonExports["sniffMedia"]) {
  const addon = parseAddonExports({
    file: "fake",
    exports: {
      addonVersion: () => "test",
      cssRegistry: () => "",
      declarationProblem: () => null,
      declarationWarning: () => null,
      checkStylesheet: () => null,
      matchMedia: () => null,
      StyleEngine: class {},
      ...(sniff === undefined ? {} : { sniffMedia: sniff })
    }
  });
  installAddon(addon);
}

test("without the sniffer the extension decides, as before", () => {
  addonWith(undefined);
  assert.deepEqual(
    readIconSource(
      write({
        name: "logo.svg",
        content: SVG_TEXT
      })
    ),
    { svg: SVG_TEXT }
  );
  assert.deepEqual(
    readIconSource(
      write({
        name: "logo.png",
        content: PNG_HEAD
      })
    ),
    {
      png: PNG_HEAD.toString("base64")
    }
  );
});

test("the content decides: a .png that holds an SVG is an SVG", () => {
  addonWith(sniffMedia);
  assert.deepEqual(
    readIconSource(
      write({
        name: "really-svg.png",
        content: SVG_TEXT
      })
    ),
    { svg: SVG_TEXT }
  );
  assert.deepEqual(
    readIconSource(
      write({
        name: "really-png.svg",
        content: PNG_HEAD
      })
    ),
    {
      png: PNG_HEAD.toString("base64")
    }
  );
});

test("a file with an image extension and other content is refused by name", () => {
  addonWith(sniffMedia);
  const file = write({
    name: "notes.png",
    content: "just text"
  });
  assert.throws(() => readIconSource(file), /notes\.png.*no image/u);
});
