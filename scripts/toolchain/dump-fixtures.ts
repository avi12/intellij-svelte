// Runs the TypeScript i18n and manifest code over the cases of their tests and writes what it answers as JSON
// fixtures, which the Rust toolchain crate's tests compare its own output with, and the generated extension point
// tables as the data the crate reads: `bun scripts/toolchain/dump-fixtures.ts`
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { z } from "zod";

import { localizePluginXml } from "#src/i18n/build/localize.js";
import { applyI18n, readI18n, withPrelude } from "#src/i18n/build/plan.js";
import { catalogProblems, unusedMessages } from "#src/i18n/build/problems.js";
import { bundleFile, bundleValue, renderProperties } from "#src/i18n/build/properties.js";
import { parseCatalog } from "#src/i18n/catalog.js";
import { CATALOGS, MESSAGE_CASES } from "#src/i18n/conformance.cases.js";
import { formatMessage } from "#src/i18n/format.js";
import { bidiOf, localeChain, normalizeLocale } from "#src/i18n/locale.js";
import { declarativeSchema } from "#src/manifest/declarative.js";
import { BEAN_POINT_SHAPE, BEAN_POINT_TAGS, MODEL_BUILD } from "#src/manifest/generated/extension-points.js";
import { renderDeclarative } from "#src/manifest/render.js";
import { planResources } from "#src/manifest/resources.js";

const REPOSITORY = path.resolve(import.meta.dirname, "../..");
const CRATE = path.join(REPOSITORY, "native/crates/toolchain");
const OUT = path.join(CRATE, "tests/fixtures");
const ROOT_MARK = "<root>";
// Keys the cases need in shapes the naming convention keeps out of object literals.
const DOUBLE_UNDERSCORED = "a__b__";
const ISRAELI_HEBREW = "he_IL";
const SNAKE_CASED = "a_b";

/**
 * What a call answers, or the message it throws.
 *
 * @param run - The call.
 * @returns `{ ok }` or `{ error }`.
 * @example
 * outcome(() => 1); // { ok: 1 }
 */
function outcome(run: () => unknown) {
  try {
    return { ok: run() };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Writes one fixture file.
 *
 * @param options - The file name and its cases.
 * @example
 * write({ name: "x.json", cases: [] });
 */
function write({ name, cases }: { name: string; cases: unknown }) {
  writeFileSync(path.join(OUT, name), `${JSON.stringify(cases, undefined, 2)}\n`);
}

/**
 * A temporary folder with the given files, removed after the run.
 *
 * @param options - The files by their relative path, and what runs with the folder.
 * @returns What the run returns.
 * @example
 * withFolder({ files: { "a.txt": "a" }, run: root => root });
 */
function withFolder({ files, run }: { files: Readonly<Record<string, string>>; run: (root: string) => unknown }) {
  const root = mkdtempSync(path.join(tmpdir(), "toolchain-fixture-"));
  try {
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), text);
    }
    const text = JSON.stringify(run(root))
      .replaceAll(JSON.stringify(root).slice(1, -1), ROOT_MARK)
      .replaceAll(root.replaceAll("\\", "/"), ROOT_MARK);
    const parsed: unknown = JSON.parse(text);
    return z.record(z.string(), z.unknown()).parse(parsed);
  } finally {
    rmSync(root, {
      recursive: true,
      force: true
    });
  }
}

const SUBSTITUTIONS = [
  undefined,
  "Avi",
  ["Avi", "3"],
  ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
  "x"
];
const EXTRA_ENTRIES = [
  { message: "$ab$cd$ $1abc$ $$$ $ $9$x $10" },
  {
    message: "$P$ $q$",
    placeholders: {
      p: {
        content: "[$1|$2|$0]"
      },
      P: {
        content: "last $3"
      },
      Q: {
        content: "$$1"
      }
    }
  },
  { message: "It's $1 and {0}" },
  { message: "Don't" },
  { message: "שלום $1 \u{1F600}" }
];

/**
 * The format and locale fixtures, from the conformance cases.
 *
 * @example
 * dumpFormat();
 */
function dumpFormat() {
  const entries = [...Object.values(CATALOGS).flatMap(catalog => Object.values(catalog)), ...EXTRA_ENTRIES];
  const substitutionSets = [...SUBSTITUTIONS, ...MESSAGE_CASES.map(([, , , substitutions]) => substitutions)];
  write({
    name: "format.json",
    cases: entries.flatMap(entry =>
      substitutionSets.map(substitutions => ({
        entry,
        substitutions,
        out: formatMessage({
          entry,
          ...(substitutions === undefined ? {} : { substitutions })
        })
      }))
    )
  });
  const locales = [
    ...new Set([
      ...MESSAGE_CASES.map(([, locale]) => locale),
      "he-IL",
      "en_US",
      "",
      "_",
      "PT-br-x",
      "zh_hant_TW",
      "ckb",
      "iw"
    ])
  ];
  write({
    name: "locale.json",
    cases: locales.map(locale => ({
      locale,
      normalized: normalizeLocale(locale),
      chain: localeChain({
        locale,
        defaultLocale: "en"
      }),
      chainHe: localeChain({
        locale,
        defaultLocale: "he_IL"
      }),
      bidi: bidiOf(locale)
    }))
  });
}

const CATALOG_TEXTS = [
  '{"a-b":{"message":"x"}}',
  '{"a-b":{"message":1}}',
  '{"a":{"message":1}}',
  '{"a":{"message":"x","extra":1,"zz":2}}',
  '{"a":{}}',
  "[]",
  '{"a":{"message":"x","placeholders":{"p":{"content":3,"q":1}}}}',
  '{"a":5}',
  '{"a":{"message":"x","description":null}}',
  '"s"',
  "null",
  "true",
  "1",
  '{"a":{"message":"x","placeholders":[]}}',
  '{"2":{"message":"x"},"1":{"message":"y"},"b":{"message":"z"},"@@a":{"message":"w"}}',
  '{"a":{"message":"x","placeholders":{"p":{}}}}',
  '{"a":{"message":true,"description":2,"x":1}}',
  '{"":{"message":"x"}}',
  '{"a":{"message":[],"placeholders":{"p":{"content":"c","example":"e"}}}}',
  '{"a":{"message":{}},"b c":{"message":"d"}}'
];

const BUILD_CATALOGS = {
  en: {
    run: {
      message: "Run it"
    },
    runDescription: {
      message: 'Runs the "thing"'
    },
    greet: {
      message: "It's $1",
      description: "needs a name"
    },
    settings: {
      message: "Todo"
    },
    tool: {
      message: "Todo & $$ List"
    },
    Zeta: {
      message: "z\\n\nline é \u{1F600}"
    },
    "10": {
      message: "ten"
    },
    [DOUBLE_UNDERSCORED]: {
      message: "ab $ &amp;"
    }
  },
  he: {
    run: {
      message: "הרץ"
    },
    runDescription: {
      message: "מריץ"
    },
    greet: {
      message: "זה $1"
    },
    settings: {
      message: "משימות"
    },
    tool: {
      message: "כלי"
    },
    Zeta: {
      message: "ז"
    },
    "10": {
      message: "עשר"
    },
    [DOUBLE_UNDERSCORED]: {
      message: "אב"
    }
  },
  [ISRAELI_HEBREW]: {
    run: {
      message: "ישראל"
    }
  },
  fr: {
    run: {
      message: "Lance"
    }
  }
};

const XMLS = [
  [
    "<idea-plugin>",
    '<action id="a.run" text="__MSG_run__" description="__MSG_runDescription__"/>',
    '<group id="g" text="__MSG_greet__" popup="true">',
    '<applicationConfigurable id="s" displayName="__MSG_settings__"/>',
    '<projectConfigurable instance="x" displayName="__MSG_settings__" key="old"/>',
    '<toolWindow id="__MSG_tool__" anchor="right" factoryClass="F"/>',
    "<notification>__MSG_Zeta__ and __MSG_10__ and __MSG_a__b____</notification>",
    '<actionX text="__MSG_run__"/>',
    "</idea-plugin>"
  ].join("\n"),
  '<idea-plugin url="x"><resource-bundle>own</resource-bundle><action id="a" text="__MSG_run__" text="__MSG_run__"/></idea-plugin>',
  '<idea-plugin><action id="a" text="__MSG_nope__"/></idea-plugin>',
  '<idea-plugin><group text="__MSG_nope2__"/></idea-plugin>',
  "<plugin>__MSG_run__</plugin>",
  '<idea-plugin\n  require-restart="true"><toolWindow id="__MSG_Zeta__"/></idea-plugin>',
  '<idea-plugin><action\tid="x"  text="__MSG_run__"\ndescription="__MSG_greet__" icon="__MSG_run__ "></action></idea-plugin>'
];

/**
 * The fixtures of the i18n build: catalogs, problems, properties and the localized descriptor.
 *
 * @example
 * dumpBuild();
 */
function dumpBuild() {
  write({
    name: "catalog.json",
    cases: CATALOG_TEXTS.map(text => ({
      text,
      ...outcome(() =>
        parseCatalog({
          text,
          file: "F"
        })
      )
    }))
  });
  const broken = {
    en: BUILD_CATALOGS.en,
    he: {
      run: {
        message: "x"
      },
      greet: {
        message: "זה $2",
        placeholders: {
          p: {
            content: "$0"
          }
        }
      },
      extra: {
        message: "y"
      }
    },
    fr: {
      run: {
        message: "$1"
      },
      greet: {
        message: "$1"
      }
    }
  };
  write({
    name: "problems.json",
    cases: [
      {
        catalogs: BUILD_CATALOGS,
        defaultLocale: "en",
        out: catalogProblems({
          catalogs: BUILD_CATALOGS,
          defaultLocale: "en"
        })
      },
      {
        catalogs: broken,
        defaultLocale: "en",
        out: catalogProblems({
          catalogs: broken,
          defaultLocale: "en"
        })
      },
      {
        catalogs: broken,
        defaultLocale: "he",
        out: catalogProblems({
          catalogs: broken,
          defaultLocale: "he"
        })
      },
      {
        catalogs: broken,
        defaultLocale: "de",
        out: catalogProblems({
          catalogs: broken,
          defaultLocale: "de"
        })
      }
    ]
  });
  const sources = [['getMessage("run")', "__MSG_greet__"], ["'settings' \"tool\"", "__MSG_Zeta__ 10"], []];
  write({
    name: "unused.json",
    cases: sources.map(list => ({
      catalog: BUILD_CATALOGS.en,
      sources: list,
      out: unusedMessages({
        catalog: BUILD_CATALOGS.en,
        sources: list
      })
    }))
  });
  const entries = [...Object.values(BUILD_CATALOGS).flatMap(catalog => Object.values(catalog)), ...EXTRA_ENTRIES];
  write({
    name: "bundle-value.json",
    cases: entries.map(entry => ({
      entry,
      out: bundleValue(entry)
    }))
  });
  const lines = [
    {
      b: "é",
      a: "x"
    },
    {
      "a b": "1",
      [SNAKE_CASED]: "2",
      "a-b": "3",
      "a.b": "4",
      a1: "5",
      ab: "6",
      aB: "7",
      Ab: "8",
      "": "9",
      "toolwindow.stripe.כלי": "10",
      "action.x": "\\ \n \t \u{1F600}",
      actionX: "=:#!"
    }
  ];
  write({
    name: "properties.json",
    cases: lines.map(map => ({
      lines: map,
      out: renderProperties(map)
    }))
  });
  const bundles = [
    ["messages.PluginBundle", "he", false],
    ["messages.PluginBundle", "en", true],
    ["Bundle", "fr", false],
    ["a.b.c", "x", true]
  ] as const;
  write({
    name: "bundle-file.json",
    cases: bundles.map(([bundle, locale, isDefault]) => ({
      bundle,
      locale,
      isDefault,
      out: bundleFile({
        bundle,
        locale,
        isDefault
      })
    }))
  });
  const bundleNames = ["messages.PluginBundle", "B$&$1$$"];
  write({
    name: "localize.json",
    cases: XMLS.flatMap(xml =>
      bundleNames.map(bundle => ({
        xml,
        catalogs: BUILD_CATALOGS,
        defaultLocale: "en",
        bundle,
        ...outcome(() =>
          localizePluginXml({
            xml,
            catalogs: BUILD_CATALOGS,
            defaultLocale: "en",
            bundle
          })
        )
      }))
    )
  });
}

const I18N_CONFIG = {
  defaultLocale: "en",
  dir: "_locales",
  bundle: "messages.PluginBundle"
};

/**
 * The fixtures of the i18n plan: a project's catalogs read from disk, the prelude and the bundle files.
 *
 * @example
 * dumpPlan();
 */
function dumpPlan() {
  const projects: Readonly<Record<string, string>>[] = [
    {
      "_locales/en/messages.json": JSON.stringify({
        run: {
          message: "Run"
        }
      }),
      "_locales/he/messages.json": JSON.stringify({
        run: {
          message: "הרץ"
        }
      }),
      "_locales/notes.txt": "x",
      "_locales/empty/x.json": "{}"
    },
    {
      "_locales/en/messages.json": JSON.stringify({
        run: {
          message: "Run"
        }
      }),
      "_locales/he/messages.json": "{}"
    },
    { "_locales/he/messages.json": "{}" },
    { "_locales/en/messages.json": '{"run":{"message":1}}' }
  ];
  const xml = '<idea-plugin><action id="a" text="__MSG_run__"/></idea-plugin>';
  write({
    name: "plan.json",
    cases: projects.map(files => ({
      files,
      config: I18N_CONFIG,
      xml,
      ...withFolder({
        files,
        run: root =>
          outcome(() => {
            const { catalogs, prelude } = readI18n({
              root,
              config: I18N_CONFIG
            });
            return {
              catalogs,
              prelude,
              applied: applyI18n({
                pluginXml: xml,
                catalogs,
                config: I18N_CONFIG
              })
            };
          })
      })
    }))
  });
  write({
    name: "prelude.json",
    cases: [
      ["a;", "b;"],
      [undefined, "b;"]
    ].map(([prelude, source = ""]) => ({
      prelude,
      source,
      out: withPrelude({
        prelude,
        source
      })
    }))
  });
}

const DECLARATIVES = [
  {
    extensions: {
      "com.intellij.notificationGroup": [
        {
          id: 'Tom & "Jerry"',
          displayType: "BALLOON",
          isLogByDefault: false,
          order: "first"
        }
      ],
      "com.intellij.experimentalFeature": [
        {
          id: "todo.fast",
          percentOfUsers: 50,
          description: "Faster <lists>"
        }
      ]
    }
  },
  {
    url: "https://example.com",
    isRestartRequired: true,
    changeNotes: "<b>New</b>",
    resourceBundle: "messages.Todo",
    incompatibleWith: ["com.other", "a&b"],
    productDescriptor: {
      code: "PTODO",
      releaseDate: "20260131",
      releaseVersion: "20261",
      isOptional: true,
      isEap: false
    },
    depends: [
      "com.intellij.modules.platform",
      { plugin: "com.intellij.modules.json" },
      {
        plugin: "com.intellij.css",
        isOptional: true,
        extensions: {
          "com.intellij.registryKey": [
            {
              key: "todo.css",
              defaultValue: "true",
              description: "CSS"
            }
          ]
        }
      },
      {
        plugin: "org.jetbrains.plugins.yaml",
        isOptional: true,
        configFile: "todo-yaml.xml"
      },
      {
        plugin: "empty",
        isOptional: true,
        extensions: {}
      }
    ],
    applicationListeners: [
      {
        topic: "com.intellij.ide.AppLifecycleListener",
        class: "com.example.Listener",
        activeInHeadlessMode: false,
        os: "mac"
      }
    ],
    projectListeners: [
      {
        topic: "T",
        class: "C",
        activeInTestMode: true
      }
    ],
    extensionPoints: [
      {
        name: "exporter",
        beanClass: "com.example.ExporterBean",
        with: [
          {
            attribute: "implementationClass",
            implements: "com.example.Exporter"
          }
        ]
      },
      {
        name: "plain",
        interface: "com.example.Plain",
        isDynamic: false,
        area: "IDEA_PROJECT",
        with: []
      }
    ]
  },
  {},
  {
    applicationListeners: [],
    extensionPoints: [],
    extensions: {}
  },
  {
    isRestartRequired: false,
    extensions: {
      "com.intellij.experimentalFeature": [
        {
          id: "f",
          percentOfUsers: 0
        },
        {
          id: "g",
          percentOfUsers: -7,
          os: "windows"
        }
      ]
    }
  }
];

/**
 * The fixtures of the manifest: the declarative descriptor parsed and rendered, and the planned resources.
 *
 * @example
 * dumpManifest();
 */
function dumpManifest() {
  write({
    name: "render.json",
    cases: DECLARATIVES.map(input => {
      const parsed = declarativeSchema.parse(input);
      return {
        input,
        parsed,
        out: renderDeclarative(parsed)
      };
    })
  });
  const files = {
    "themes/dark.theme.json": "{}",
    "Keys.xml": "<keymap/>",
    "a.xml": "<a/>"
  };
  const resourceCases = [
    [
      "themes",
      {
        from: "Keys.xml",
        to: "/keymaps/Keys.xml"
      },
      {
        from: "a.xml",
        to: "\\\\x\\..\\y/./a.xml"
      }
    ],
    ["missing.json"],
    [
      {
        from: "a.xml",
        to: "../a.xml"
      }
    ],
    [
      {
        from: "a.xml",
        to: "a/../../b"
      }
    ],
    [
      {
        from: "a.xml",
        to: "..b"
      }
    ],
    [
      {
        from: "a.xml",
        to: "./"
      }
    ],
    [
      {
        from: "a.xml",
        to: "/"
      }
    ],
    [
      {
        from: "a.xml",
        to: "C:/x"
      }
    ],
    [
      {
        from: "a.xml",
        to: "META-INF/plugin.xml"
      }
    ],
    [
      {
        from: "a.xml",
        to: "META-INF//x/../plugin.xml"
      }
    ],
    [
      "a.xml",
      {
        from: "a.xml",
        to: "a.xml"
      }
    ],
    [
      "a.xml",
      {
        from: "themes/../a.xml",
        to: "b/"
      },
      {
        from: "a.xml",
        to: "b"
      }
    ]
  ];
  write({
    name: "resources.json",
    cases: resourceCases.map(resources => ({
      resources,
      ...withFolder({
        files,
        run: root =>
          outcome(() =>
            planResources({
              resources,
              root
            })
          )
      })
    }))
  });
}

/**
 * The generated extension point tables as data the Rust crate embeds: each point's attributes in the
 * order zod gives them, their types, and the ones written as child tags.
 *
 * @example
 * dumpPoints();
 */
function dumpPoints() {
  const points = Object.entries(BEAN_POINT_SHAPE).map(([name, schema]) => {
    const { properties = {}, required = [] } = z.toJSONSchema(schema.unwrap().element, { io: "input" });
    return {
      name,
      attributes: Object.entries(properties).map(([attribute, value]) => {
        const {
          type,
          enum: values,
          minLength
        } = z
          .object({
            type: z.string(),
            enum: z.array(z.string()).optional(),
            minLength: z.number().optional()
          })
          .parse(value);
        return {
          name: attribute,
          type,
          values,
          minLength,
          isRequired: required.includes(attribute)
        };
      }),
      tags: BEAN_POINT_TAGS[name] ?? []
    };
  });
  const file = path.join(CRATE, "data/extension-points.json");
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(
    file,
    JSON.stringify({
      modelBuild: MODEL_BUILD,
      points
    })
  );
  // Written the way the repository's formatter writes it, so a fresh dump leaves no diff.
  execFileSync(process.execPath, ["node_modules/oxfmt/bin/oxfmt", "--config", ".oxfmtrc.json", file], {
    cwd: REPOSITORY,
    stdio: "ignore"
  });
}

mkdirSync(OUT, { recursive: true });
dumpPoints();
dumpFormat();
dumpBuild();
dumpPlan();
dumpManifest();
