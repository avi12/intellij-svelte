import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { themeKind } from "#src/pipeline/kinds/cosmetics/theme.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { HostFile } from "#src/pipeline/kinds/definition.js";

import { resolveThemes } from "./resolve.ts";
import { parseBundledUiKeys, parseSchemeKeys, parseUiMetadata, parseWildcardKeys } from "./theme-keys-source.ts";
import type { ThemeOptions } from "./types.ts";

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

test("a key the IDE does not document is refused, naming the file and the key", async () => {
  await assert.rejects(
    planTheme({
      name: "X",
      isDark: true,
      ui: {
        "Button.nope": "#ffffff"
      }
    }),
    /dusk\.theme\.ts: ui has no key "Button\.nope"/u
  );
});

test("a value that is no colour is refused with the ways to write one", async () => {
  await assert.rejects(
    planTheme({
      name: "X",
      isDark: true,
      ui: {
        "ProgressBar.progressColor": "#12"
      }
    }),
    /ui\["ProgressBar\.progressColor"\] is "#12", which is not a colour: write #rrggbb/u
  );
});

test("the editor scheme refuses transparency, two effects and an unknown font style", async () => {
  await assert.rejects(
    planTheme({
      name: "X",
      isDark: true,
      editorScheme: {
        attributes: {
          DEFAULT_KEYWORD: {
            foreground: "#11223344"
          }
        }
      }
    }),
    /no transparency here: write #rrggbb/u
  );
  await assert.rejects(
    planTheme({
      name: "X",
      isDark: true,
      editorScheme: {
        attributes: {
          DEFAULT_KEYWORD: {
            effects: {
              wave: "#ff0000",
              underline: "#ff0000"
            }
          }
        }
      }
    }),
    /effects needs exactly one of/u
  );
  await assert.rejects(
    planTheme({
      name: "X",
      isDark: true,
      editorScheme: {
        attributes: {
          DEFAULT_KEYWORD: {
            fontStyle: "heavy"
          }
        }
      }
    }),
    /fontStyle is "heavy"/u
  );
});

test("a parent that is none of the IDE's themes and a missing name are refused", async () => {
  await assert.rejects(
    planTheme({
      name: "X",
      parent: "Nope"
    }),
    /parent is "Nope", which is none of the IDE's themes/u
  );
  await assert.rejects(planTheme({}), /a theme file exports its options/u);
});

test("the IDE's files give the ui keys, the scheme keys and the wildcard keys", () => {
  assert.deepEqual(parseUiMetadata('{ "ui": [{ "key": "A.b", "description": "d" }, { "key": "C.d" }] }'), [
    {
      key: "A.b",
      description: "d"
    },
    { key: "C.d" }
  ]);
  assert.deepEqual(
    parseBundledUiKeys(['{ "ui": { "*": { "x": 1 }, "A": { "b": "#fff", "c": { "d": 1 } }, "E.f": 2 } }']),
    ["E.f", "A.b", "A.c.d"]
  );
  assert.deepEqual(parseWildcardKeys(['{ "ui": { "*": { "background": "#fff" } } }', "{}"]), ["background"]);
  assert.deepEqual(
    parseSchemeKeys(
      `<component><scheme name="Default"><colors><option name="CARET_COLOR" value="0"/></colors>
      <attributes><option name="DEFAULT_KEYWORD"><value><option name="FOREGROUND" value="000080"/></value></option>
      <option name="DEFAULT_STRING" baseAttributes="DEFAULT_KEYWORD"/></attributes></scheme></component>`
    ),
    {
      colors: ["CARET_COLOR"],
      attributes: ["DEFAULT_KEYWORD", "DEFAULT_STRING"]
    }
  );
});

test("backgrounds are copied into the plugin and icon colours become the colour palette", () => {
  function resolve(theme: ThemeOptions) {
    return resolveThemes({
      theme,
      entrypointName: "dusk",
      pluginId: "com.example.dusk",
      vendor: "Example",
      file: FILE
    });
  }

  const [theme] = resolve({
    name: "Dusk",
    isDark: true,
    colors: {
      accent: "#3574f0"
    },
    background: {
      image: "images/hills.PNG"
    },
    iconColors: {
      "Actions.Red": "accent"
    }
  });
  assert.deepEqual(theme?.files, [
    {
      source: "images/hills.PNG",
      resource: "/themes/dusk-background.png"
    }
  ]);
  assert.deepEqual(theme.json["icons"], {
    ColorPalette: {
      "Actions.Red": "#3574f0"
    }
  });
  assert.throws(
    () =>
      resolve({
        name: "Dusk",
        background: {
          image: "hills.gif"
        }
      }),
    /background[.]image/u
  );
});

test("a theme names a parent and an exported scheme per side, its own icons, and keeps its id", () => {
  const [light, dark] = resolveThemes({
    theme: {
      name: "Dusk",
      id: "com.example.kept",
      parent: {
        light: "Islands Light",
        dark: "Islands Dark"
      },
      editorScheme: {
        light: "schemes/day.icls",
        dark: "schemes/night.xml"
      },
      ui: {
        "ToolWindow.background": "#101010"
      },
      icons: {
        "/actions/compile.svg": "icons/factory.svg"
      }
    },
    entrypointName: "dusk",
    pluginId: "com.example.dusk",
    vendor: "Example",
    file: FILE
  });
  assert.equal(light?.id, "com.example.kept-light");
  assert.equal(dark?.json["parentTheme"], "Islands Dark");
  assert.equal(dark.json["editorScheme"], "/colorSchemes/dusk-dark.xml");
  assert.deepEqual(dark.json["ui"], {
    "Island.borderColor": "#101010",
    "ToolWindow.background": "#101010"
  });
  assert.deepEqual(
    dark.files.map(({ source }) => source),
    ["icons/factory.svg", "schemes/night.xml"]
  );
});

test("a background picture is named without a leading slash, which the IDE's class loader cannot find", () => {
  const [theme] = resolveThemes({
    theme: {
      name: "Dusk",
      isDark: true,
      background: {
        image: "images/hills.png"
      }
    },
    entrypointName: "dusk",
    pluginId: "com.example.dusk",
    vendor: "Example",
    file: FILE
  });
  assert.deepEqual(theme?.json["background"], {
    image: "themes/dusk-background.png",
    transparency: 15,
    fill: "scale",
    anchor: "center"
  });
});

test("a bevel points the controls' borders at the host's and passes its measurements; ids may be given per side", () => {
  const [light, dark] = resolveThemes({
    theme: {
      name: "Cyberpunk",
      id: {
        light: "CyberpunkLight",
        dark: "CyberpunkDark"
      },
      bevel: {
        size: 7,
        width: 2,
        buttonPadding: "3,14,3,14"
      }
    },
    entrypointName: "cyberpunk",
    pluginId: "com.example.cyberpunk",
    vendor: "Example",
    file: FILE
  });
  assert.equal(light?.id, "CyberpunkLight");
  assert.equal(dark?.id, "CyberpunkDark");
  const components = dark.json["ui"];
  assert.ok(typeof components === "object" && components !== null);
  assert.deepEqual(
    Object.entries(components).filter(([key]) => key === "Button.border" || key.startsWith("IntellijSvelte")),
    [
      ["Button.border", "com.avi12.intellijsvelte.themes.BevelBorder"],
      ["IntellijSvelte.bevel.size", 7],
      ["IntellijSvelte.bevel.width", 2],
      ["IntellijSvelte.bevel.buttonInsets", "3,14,3,14"]
    ]
  );
});

test("undocumented keys pass unchecked, values may differ per side, and a colour may be none or one-sided", () => {
  const [light, dark] = resolveThemes({
    theme: {
      name: "Dusk",
      colors: {
        accent: "#3574f0",
        deep: {
          dark: "#101010"
        }
      },
      ui: {
        "Window.undecorated.border": {
          light: "1,1,1,1,ffffff",
          dark: "1,1,1,1,000000"
        }
      },
      editorScheme: {
        colors: {
          SELECTION_FOREGROUND: "none"
        }
      },
      undocumented: {
        ui: {
          "Popup.Border.color": "accent"
        },
        editorColors: {
          PROMOTION_PANE: "#202020"
        },
        editorAttributes: {
          DEFAULT_INSTANCE_METHOD: {
            foreground: "accent",
            effects: {
              underline: "accent"
            }
          }
        }
      }
    },
    entrypointName: "dusk",
    pluginId: "com.example.dusk",
    vendor: "Example",
    file: FILE
  });
  assert.deepEqual(light?.json["colors"], {
    accent: "#3574f0"
  });
  assert.deepEqual(dark?.json["ui"], {
    "Window.undecorated.border": "1,1,1,1,000000",
    "Popup.Border.color": "accent"
  });
  assert.deepEqual(dark.scheme?.colors, {
    SELECTION_FOREGROUND: "",
    PROMOTION_PANE: "202020"
  });
  assert.deepEqual(dark.scheme.attributes.at(-1), {
    name: "DEFAULT_INSTANCE_METHOD",
    inheritsFrom: undefined,
    foreground: "3574f0",
    background: undefined,
    fontType: undefined,
    errorStripe: undefined,
    effectType: 1,
    effectColor: "3574f0"
  });
});
