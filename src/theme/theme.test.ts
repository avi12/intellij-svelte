import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { themeKind } from "#src/pipeline/kinds/cosmetics/theme.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { HostFile } from "#src/pipeline/kinds/definition.js";

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example.dusk",
    name: "Dusk",
    vendor: {
      name: "Example"
    },
    description: "A theme."
  }
});
const FILE = "/app/entrypoints/dusk.theme.ts";

const BOTH_SIDES = {
  name: "Dusk",
  colors: {
    accent: "light-dark(#3574f0, #5b7fd6)"
  },
  ui: {
    "*": {
      selectionBackground: "accent"
    },
    "ProgressBar.progressColor": "accent",
    "Button.arc": 6
  },
  editorScheme: {
    colors: {
      SELECTION_BACKGROUND: "accent"
    },
    attributes: {
      DEFAULT_KEYWORD: {
        foreground: "#CF8E6D",
        fontStyle: "bold"
      },
      ERRORS_ATTRIBUTES: {
        effects: {
          wave: "light-dark(#d93025, #ff6b68)"
        }
      },
      DEFAULT_STRING: {
        inheritsFrom: "DEFAULT_KEYWORD"
      }
    }
  },
  icons: {
    "/icons/old.svg": "/icons/new.svg"
  }
};

function planTheme(theme: unknown) {
  return bindKind(themeKind).plan({
    entrypoints: [
      {
        kind: themeKind.kind,
        name: "dusk",
        file: FILE
      }
    ],
    config: CONFIG,
    async exportsOf() {
      return { theme };
    }
  });
}

function golden(name: string) {
  return readFileSync(new URL(`fixtures/${name}`, import.meta.url), "utf8");
}

function contentOf(file: HostFile | undefined) {
  return file !== undefined && "content" in file ? file.content : undefined;
}

test("a theme with no isDark makes a light and a dark theme from one palette, matching the golden files", async () => {
  const plan = await planTheme(BOTH_SIDES);
  const files = plan.hostFiles;
  assert.equal(contentOf(files["src/main/resources/themes/dusk-light.theme.json"]), golden("dusk-light.theme.json"));
  assert.equal(contentOf(files["src/main/resources/themes/dusk-dark.theme.json"]), golden("dusk-dark.theme.json"));
  assert.equal(contentOf(files["src/main/resources/colorSchemes/dusk-light.xml"]), golden("dusk-light.xml"));
  assert.equal(contentOf(files["src/main/resources/colorSchemes/dusk-dark.xml"]), golden("dusk-dark.xml"));
  assert.deepEqual(plan.pluginXml.extensions, [
    '<themeProvider id="com.example.dusk.dusk-light" path="/themes/dusk-light.theme.json"/>',
    '<bundledColorScheme id="Dusk Light" path="/colorSchemes/dusk-light"/>',
    '<themeProvider id="com.example.dusk.dusk-dark" path="/themes/dusk-dark.theme.json"/>',
    '<bundledColorScheme id="Dusk Dark" path="/colorSchemes/dusk-dark"/>'
  ]);
  assert.deepEqual(plan.entryModule, {});
});

test("a theme with isDark is one theme named as the entrypoint, with no scheme file when it has no editorScheme", async () => {
  const plan = await planTheme({
    name: "Toy Dusk",
    isDark: true,
    parent: "Darcula",
    ui: {
      "Button.default.startBackground": "light-dark(#ffffff, #5b7fd6)"
    }
  });
  assert.deepEqual(Object.keys(plan.hostFiles), ["src/main/resources/themes/dusk.theme.json"]);
  assert.deepEqual(JSON.parse(contentOf(plan.hostFiles["src/main/resources/themes/dusk.theme.json"]) ?? ""), {
    name: "Toy Dusk",
    dark: true,
    author: "Example",
    parentTheme: "Darcula",
    ui: {
      "Button.default.startBackground": "#5b7fd6"
    }
  });
  assert.deepEqual(plan.pluginXml.extensions, [
    '<themeProvider id="com.example.dusk.dusk" path="/themes/dusk.theme.json"/>'
  ]);
});

// What a theme may hold is tested where it is decided, in `tooling/crates/theme-engine/tests/`
test("what the theme engine refuses stops the build in its own words, naming the file", async () => {
  await assert.rejects(planTheme({}), /a theme file exports its options/u);
  await assert.rejects(
    planTheme({
      name: "X",
      ui: {
        "Button.nope": "#ffffff"
      }
    }),
    /dusk\.theme\.ts: ui has no key "Button\.nope"/u
  );
});

// What the dev loop compares: a change rewrites theme files alone, which apply on screen; a theme that appears or goes
// also changes plugin.xml and the ids the host reads, which the running host applies (`host-hot`'s plan tests)
test("an edit of a theme planned again shows in its files, and one that adds or removes a side in plugin.xml", async () => {
  const dark = {
    name: "Dusk",
    isDark: true,
    ui: {
      "ToolWindow.background": "#101010"
    }
  };
  const before = await planTheme(dark);
  const edited = await planTheme({
    ...dark,
    ui: {
      "ToolWindow.background": "#202020"
    }
  });
  assert.deepEqual(edited.pluginXml, before.pluginXml);
  assert.deepEqual(edited.hostProperties, before.hostProperties);
  assert.deepEqual(Object.keys(edited.hostFiles), Object.keys(before.hostFiles));
  assert.notDeepEqual(edited.hostFiles, before.hostFiles);

  const both = await planTheme({ name: "Dusk" });
  assert.equal(both.pluginXml.extensions?.length, 2);
  assert.equal(before.pluginXml.extensions?.length, 1);
  assert.notDeepEqual(both.hostProperties, before.hostProperties);
});
