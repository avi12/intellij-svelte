import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

// The engine is imported again after a rebuild, the modules outside its folder are not: the runtime keeps the copy it
// started with. A named import of something that copy lacks fails the engine's link, and the old engine, which knows
// none of the newer helpers (`__vite_ssr_forward__`), keeps every later hot update from applying.

const ENGINE = import.meta.dirname;
const OUTSIDE_IMPORT = /^import\s+(?!type\b)(?<clause>[^;]*?)\s+from\s+"(?<specifier>#src\/[^"]+)"/gmu;
const NAMESPACE = /^\*\s+as\s+\w+$/u;

function sources(folder: string) {
  return readdirSync(folder, {
    recursive: true,
    encoding: "utf8"
  })
    .filter(file => {
      const isSource = file.endsWith(".ts") && !file.endsWith(".test.ts");
      return isSource && !file.includes("fixtures");
    })
    .map(file => path.join(folder, file));
}

test("the engine reaches modules outside its folder only through their namespace", () => {
  const named = sources(ENGINE).flatMap(file =>
    [...readFileSync(file, "utf8").matchAll(OUTSIDE_IMPORT)].flatMap(({ groups }) => {
      const specifier = groups?.["specifier"] ?? "";
      const isInside = specifier.startsWith("#src/dev/native/engine/");
      const isAllowed = isInside || NAMESPACE.test(groups?.["clause"] ?? "");
      return isAllowed ? [] : [`${path.basename(file)}: ${specifier}`];
    })
  );
  assert.deepEqual(named, []);
});
