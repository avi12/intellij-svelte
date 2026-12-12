import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { pathToFileURL } from "node:url";

import { reachableClasses } from "#src/dev/native/fixtures/reachable-classes.js";

import { CLASSES_KEY } from "./contract.ts";
import { createClassRegistry } from "./registry.ts";

// An edit may add an import or a top-level declaration along with the code that reads it. What reaches a living instance
// has to read it from the new module's scope.

const folder = mkdtempSync(path.join(tmpdir(), "hot-new-names-"));
const pending: (() => void)[] = [];
const failures: string[] = [];
Reflect.set(
  globalThis,
  Symbol.for(CLASSES_KEY),
  createClassRegistry({
    report: line => failures.push(line),
    later: task => pending.push(task)
  })
);

after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);

interface Living {
  read: () => string;
  fromField?: string;
  fromConstructor?: string;
}

let versionCount = 0;

/** Runs the next version of the module, and brings the living instances up to date. */
async function version(code: string) {
  versionCount += 1;
  const file = path.join(folder, `names-${versionCount}.mjs`);
  writeFileSync(
    file,
    reachableClasses({
      code,
      id: "names"
    })
  );
  const exports: { subject: new () => Living } = await import(pathToFileURL(file).href);
  for (const task of pending.splice(0)) {
    task();
  }

  assert.deepEqual(failures, []);
  return exports;
}

const ADDITIONS = [
  {
    what: "a default import",
    declaration: 'import path from "node:path";',
    value: 'path.posix.join("a", "b")',
    expected: "a/b"
  },
  {
    what: "a named import",
    declaration: 'import { posix as slashes } from "node:path";',
    value: 'slashes.join("c", "d")',
    expected: "c/d"
  },
  {
    what: "a namespace import",
    declaration: 'import * as url from "node:url";',
    value: 'new url.URL("https://example.com/e").pathname',
    expected: "/e"
  },
  {
    what: "a top-level const",
    declaration: 'const LABEL = "const";',
    value: "LABEL",
    expected: "const"
  },
  {
    what: "a top-level function",
    declaration: 'function label() { return "function"; }',
    value: "label()",
    expected: "function"
  },
  {
    what: "a top-level class",
    declaration: 'class Label { text = "class"; }',
    value: "new Label().text",
    expected: "class"
  }
];

describe("a name an edit adds to a module", () => {
  for (const [index, { what, declaration, value, expected }] of ADDITIONS.entries()) {
    it(`is in scope of a living instance's method, field and constructor: ${what}`, async () => {
      const name = `Names${index}`;
      const first = await version(`class ${name} { read() { return ""; } }\nexport { ${name} as subject };`);
      const living = new first.subject();

      // Declared below the class, which reads it only when it runs
      await version(
        `class ${name} {
  fromField = ${value};
  constructor() { this.fromConstructor = ${value}; }
  read() { return ${value}; }
}
${declaration}
export { ${name} as subject };`
      );

      assert.equal(living.read(), expected);
      assert.equal(living.fromField, expected);
      assert.equal(living.fromConstructor, expected);
    });
  }
});
