import assert from "node:assert/strict";
import { test } from "node:test";

import { readThemeStyle } from "./stylesheet.ts";

const FILE = "/app/entrypoints/dusk.theme.svelte";

function read(css: string) {
  return readThemeStyle({
    source: `<style>${css}</style>`,
    file: FILE
  });
}

test("a stylesheet gives the palette, the components, the editor and the pictures", () => {
  const style = read(
    `
    :root { --accent: light-dark(#3574f0, #548af7); background-image: url("a.png"); opacity: 20%; }
    * { selectionBackground: var(--accent); }
    Button.default, ProgressBar { startBackground: var(--accent); }
    Button { arc: 6; }
    ::editor { CARET_COLOR: var(--accent); }
    ::editor(DEFAULT_KEYWORD) { font-weight: bold; text-decoration: underline wavy #ff0000; }
  `
  );
  assert.deepEqual(style, {
    colors: {
      accent: "light-dark(#3574f0, #548af7)"
    },
    ui: {
      "Button.default.startBackground": "accent",
      "ProgressBar.startBackground": "accent",
      "Button.arc": 6,
      "*": {
        selectionBackground: "accent"
      }
    },
    editorScheme: {
      colors: {
        CARET_COLOR: "accent"
      },
      attributes: {
        DEFAULT_KEYWORD: {
          effects: {
            wave: "#ff0000"
          },
          fontStyle: "bold"
        }
      }
    },
    background: {
      image: "a.png",
      opacity: 20
    }
  });
});

test("what a theme cannot hold is refused, naming the file", () => {
  assert.throws(() => read(".row { color: red; }"), /dusk[.]theme[.]svelte: "[.]row" is no selector/u);
  assert.throws(() => read("@media print {}"), /@media is not part of a theme/u);
  assert.throws(() => read("::editor(DEFAULT_KEYWORD) { margin: 0; }"), /has no property "margin"/u);
});
