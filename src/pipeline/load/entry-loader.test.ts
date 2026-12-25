import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { createEntryLoader } from "./entry-loader.ts";

test("an entrypoint imports through a config alias and a tsconfig path, as the bundle resolves them", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "entry-loader-"));
  try {
    mkdirSync(path.join(root, "shared"));
    mkdirSync(path.join(root, "lib"));
    writeFileSync(path.join(root, "shared", "name.ts"), 'export const NAME: string = "aliased";\n');
    writeFileSync(path.join(root, "lib", "title.ts"), 'export const TITLE: string = "pathed";\n');
    writeFileSync(
      path.join(root, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: {
          baseUrl: ".",
          paths: {
            "~/*": ["./lib/*"]
          }
        }
      })
    );
    writeFileSync(
      path.join(root, "entry.ts"),
      'import { NAME } from "@shared/name.ts";\nimport { TITLE } from "~/title.ts";\nexport const text: string = `${NAME} ${TITLE}`;\n'
    );
    const loader = await createEntryLoader({
      root,
      alias: {
        "@shared": "shared"
      }
    });
    try {
      const loaded = await loader.load(path.join(root, "entry.ts"));
      assert.equal(loaded["text"], "aliased pathed");
    } finally {
      await loader.close();
    }
  } finally {
    rmSync(root, {
      recursive: true,
      force: true
    });
  }
});

test("an entrypoint may import a dependency that is CommonJS", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "entry-loader-"));
  try {
    const dependency = path.join(root, "node_modules", "legacy");
    mkdirSync(dependency, { recursive: true });
    writeFileSync(path.join(dependency, "package.json"), JSON.stringify({ name: "legacy" }));
    writeFileSync(
      path.join(dependency, "index.js"),
      'module.exports = function legacy() {}; module.exports.greeting = "required";\n'
    );
    writeFileSync(
      path.join(root, "entry.ts"),
      'import legacy, { greeting } from "legacy";\nexport const text: string = `${legacy.greeting} ${greeting}`;\n'
    );
    const loader = await createEntryLoader({ root });
    try {
      const loaded = await loader.load(path.join(root, "entry.ts"));
      assert.equal(loaded["text"], "required required");
    } finally {
      await loader.close();
    }
  } finally {
    rmSync(root, {
      recursive: true,
      force: true
    });
  }
});

/** What the loader gives for `entry.ts` of a project of these files. */
async function loadEntry({ context, files }: { context: TestContext; files: Readonly<Record<string, string>> }) {
  const root = mkdtempSync(path.join(tmpdir(), "entry-loader-"));
  context.after(() =>
    rmSync(root, {
      recursive: true,
      force: true
    })
  );
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(root, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  }

  const loader = await createEntryLoader({ root });
  try {
    return await loader.load(path.join(root, "entry.ts"));
  } finally {
    await loader.close();
  }
}

function tsconfigOf(compilerOptions: object) {
  return JSON.stringify({ compilerOptions });
}

const CLASS_ENTRY = `import { suffix } from "@lib/suffix";
import type { Kept } from "@lib/suffix";
let heard = 0;
class Base { set named(value: number) { heard += value; } }
class Panel extends Base { empty; named = 1; typed!: number; declare left: Kept }
enum Size { Small = 1, Large }
export const seen = { keys: Object.keys(new Panel()).join(), heard, size: Size.Large, suffix };
`;
const PATHS = {
  "@lib/*": ["./lib/*"]
};

for (const { name, compilerOptions, held } of [
  {
    name: "no target",
    compilerOptions: {},
    held: ""
  },
  {
    name: "an old target",
    compilerOptions: {
      target: "ES2020"
    },
    held: ""
  },
  {
    name: "the fields of old TypeScript",
    compilerOptions: {
      useDefineForClassFields: false
    },
    held: ""
  },
  {
    name: "a target of today",
    compilerOptions: {
      target: "ESNext"
    },
    held: ""
  },
  {
    name: "no target and a resource",
    compilerOptions: {},
    held: "using held = { [Symbol.dispose]() {} };\n"
  },
  {
    name: "no target and a decorator",
    compilerOptions: {
      experimentalDecorators: true
    },
    held: "function sealed(target: object) { Object.seal(target); }\n@sealed class Sealed {}\n"
  }
]) {
  test(`an entrypoint's class has the fields of JavaScript under ${name}`, async context => {
    const { seen } = await loadEntry({
      context,
      files: {
        "tsconfig.json": tsconfigOf({
          paths: PATHS,
          ...compilerOptions
        }),
        "lib/suffix.ts": 'export interface Kept { a: 1 }\nexport const suffix = "kept";\n',
        "entry.ts": `${CLASS_ENTRY}${held}`
      }
    });
    assert.deepEqual(seen, {
      keys: "empty,named,typed",
      heard: 0,
      size: 2,
      suffix: "kept"
    });
  });
}

for (const isVerbatim of [true, false]) {
  test(`verbatimModuleSyntax ${isVerbatim} says whether an unused import of an entrypoint runs`, async context => {
    const { ran } = await loadEntry({
      context,
      files: {
        "tsconfig.json": tsconfigOf({ verbatimModuleSyntax: isVerbatim }),
        "log.ts": "export const log: string[] = [];\n",
        "effect.ts": 'import { log } from "./log.ts";\nlog.push("ran");\nexport const unused = 1;\n',
        "entry.ts":
          'import { unused } from "./effect.ts";\nimport { log } from "./log.ts";\nexport const ran = log.length > 0;\n'
      }
    });
    assert.equal(ran, isVerbatim);
  });
}

test("an entrypoint imports through the paths of a tsconfig the project's only refers to", async context => {
  const { text } = await loadEntry({
    context,
    files: {
      "tsconfig.json": JSON.stringify({
        files: [],
        references: [{ path: "./tsconfig.app.json" }]
      }),
      "tsconfig.app.json": JSON.stringify({
        compilerOptions: {
          composite: true,
          paths: PATHS
        },
        include: ["**/*.ts"]
      }),
      "lib/suffix.ts": 'export const suffix: string = "kept";\n',
      "entry.ts": 'import { suffix } from "@lib/suffix";\nexport const text: string = suffix;\n'
    }
  });
  assert.equal(text, "kept");
});

const DECORATED = `const marked: string[] = [];
function mark(target: object, name: string) { marked.push(name); }
class Panel { @mark run() {} empty; }
export const seen = { marked, keys: Object.keys(new Panel()).join() };
`;
const DECORATORS = tsconfigOf({ experimentalDecorators: true });

for (const { name, files } of [
  {
    name: "one the project's refers to",
    files: {
      "tsconfig.json": JSON.stringify({
        files: [],
        references: [{ path: "./tsconfig.app.json" }]
      }),
      "tsconfig.app.json": JSON.stringify({
        compilerOptions: {
          composite: true,
          experimentalDecorators: true
        },
        include: ["**/*.ts"]
      }),
      "entry.ts": DECORATED
    }
  },
  {
    name: "that of the module's own folder",
    files: {
      "tsconfig.json": tsconfigOf({}),
      "lib/tsconfig.json": DECORATORS,
      "lib/panel.ts": DECORATED,
      "entry.ts": 'export { seen } from "./lib/panel.ts";\n'
    }
  }
]) {
  test(`a module is read with the tsconfig that applies to it: ${name}`, async context => {
    const { seen } = await loadEntry({
      context,
      files
    });
    assert.deepEqual(seen, {
      marked: ["run"],
      keys: "empty"
    });
  });
}

test("a module that opens a resource and exports nothing runs, and its errors keep their place", async context => {
  await assert.rejects(
    loadEntry({
      context,
      files: {
        "tsconfig.json": tsconfigOf({}),
        "entry.ts":
          'interface Gone {\n  a: 1;\n}\nusing held = { [Symbol.dispose]() {} };\nconst size: number = 1;\nthrow new Error("stop");\n'
      }
    }),
    ({ message, stack }: Error) => message === "stop" && /entry\.ts:6:7/u.test(stack ?? "")
  );
});

test("an error of an entrypoint names its line and column in the source", async context => {
  await assert.rejects(
    loadEntry({
      context,
      files: {
        "tsconfig.json": tsconfigOf({}),
        "entry.ts":
          'interface Gone {\n  a: 1;\n}\nclass Panel {\n  empty;\n}\nexport const panel = new Panel();\nthrow new Error("stop");\n'
      }
    }),
    ({ stack }: Error) => /entry\.ts:8:7/u.test(stack ?? "")
  );
});

test("a syntax error of an entrypoint shows the place", async context => {
  await assert.rejects(
    loadEntry({
      context,
      files: {
        "tsconfig.json": tsconfigOf({}),
        "entry.ts": "export const fine = 1;\nexport const = 2;\n"
      }
    }),
    /entry\.ts:2:14/u
  );
});
