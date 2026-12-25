import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import { z } from "zod";

import { bundlePlugin } from "#src/pipeline/bundle/bundle.js";
import { BUNDLE_FILE } from "#src/pipeline/host/host-contract.js";

const SVELTE = path.dirname(fileURLToPath(import.meta.resolve("svelte/package.json")));
const SOURCE = `import { suffix } from "@lib/suffix";
import type { Kept } from "@lib/suffix";
const heard: string[] = [];
class Base { set named(value: number) { heard.push("setter"); } }
class Panel extends Base { empty; named = 1; typed!: number; declare left: Kept }
enum Size { Small = 1, Large }
export const seen = { keys: Object.keys(new Panel()).join(), heard: heard.length, size: Size.Large, suffix };
`;
const seenSchema = z.object({
  seen: z.object({
    keys: z.string(),
    heard: z.number(),
    size: z.number(),
    suffix: z.string()
  })
});

/** What the built plugin sees of its class, in a project with these `compilerOptions`. */
async function built({
  context,
  compilerOptions,
  source = SOURCE,
  files = {}
}: {
  context: TestContext;
  compilerOptions: object;
  source?: string;
  files?: Readonly<Record<string, string>>;
}) {
  const root = mkdtempSync(path.join(tmpdir(), "class-fields-"));
  context.after(() =>
    rmSync(root, {
      recursive: true,
      force: true
    })
  );
  mkdirSync(path.join(root, "lib"));
  writeFileSync(path.join(root, "panel.ts"), source);
  writeFileSync(path.join(root, "lib", "suffix.ts"), 'export interface Kept { a: 1 }\nexport const suffix = "kept";\n');
  writeFileSync(
    path.join(root, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        paths: {
          "@lib/*": ["./lib/*"]
        },
        ...compilerOptions
      }
    })
  );
  for (const [name, text] of Object.entries(files)) {
    writeFileSync(path.join(root, name), text);
  }
  mkdirSync(path.join(root, "node_modules"));
  // A junction, which Windows lets anyone make
  symlinkSync(SVELTE, path.join(root, "node_modules", "svelte"), "junction");
  const outDir = path.join(root, "out");
  await bundlePlugin({
    root,
    entrySource: `export * from ${JSON.stringify(path.join(root, "panel.ts").replaceAll("\\", "/"))};`,
    outDir,
    isMinified: false,
    isWritten: true
  });
  const file = path.join(outDir, BUNDLE_FILE);
  return seenSchema.parse(await import(pathToFileURL(file).href)).seen;
}

const EXPECTED = {
  keys: "empty,named,typed",
  heard: 0,
  size: 2,
  suffix: "kept"
};

for (const compilerOptions of [
  {},
  { strict: true },
  { target: "ES2020" },
  { useDefineForClassFields: false },
  { target: "ESNext" }
]) {
  test(`a built class has the fields of JavaScript under ${JSON.stringify(compilerOptions)}`, async context => {
    assert.deepEqual(
      await built({
        context,
        compilerOptions
      }),
      EXPECTED
    );
  });
}

test("a built module that holds a resource has them too", async context => {
  assert.deepEqual(
    await built({
      context,
      compilerOptions: {},
      source: `${SOURCE}using held = { [Symbol.dispose]() {} };\n`
    }),
    EXPECTED
  );
});

const FIELDS_ONLY = "class Panel { empty; named: number = 1 }\nexport const keys = Object.keys(new Panel()).join();\n";

for (const extension of ["mts", "cts"]) {
  test(`a built .${extension} module has them too`, async context => {
    const { keys } = await built({
      context,
      compilerOptions: {},
      source: `import { keys } from "./fields.${extension}";\nexport const seen = { keys, heard: 0, size: 2, suffix: "kept" };\n`,
      files: {
        [`fields.${extension}`]: FIELDS_ONLY
      }
    });
    assert.equal(keys, "empty,named");
  });
}

test("a built module is read with the tsconfig of its own folder", async context => {
  const seen = await built({
    context,
    compilerOptions: {},
    source: `import { marked, keys } from "./lib/marked.ts";
export const seen = { keys, heard: marked.length, size: 2, suffix: "kept" };
`,
    files: {
      "lib/tsconfig.json": JSON.stringify({
        compilerOptions: {
          experimentalDecorators: true
        }
      }),
      "lib/marked.ts": `export const marked: string[] = [];
function mark(target: object, name: string) { marked.push(name); }
class Panel { @mark run() {} empty; }
export const keys = Object.keys(new Panel()).join();
`
    }
  });
  assert.deepEqual(seen, {
    ...EXPECTED,
    keys: "empty",
    heard: 1
  });
});

test("a built rune module has them too", async context => {
  const { keys } = await built({
    context,
    compilerOptions: {},
    source: `import { keys } from "./fields.svelte.ts";
export const seen = { keys, heard: 0, size: 2, suffix: "kept" };
`,
    files: {
      "fields.svelte.ts": FIELDS_ONLY
    }
  });
  assert.equal(keys, "empty,named");
});
