import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";

import { applyMigration } from "#migrate/apply.js";
import { migrate } from "#migrate/migrate.js";

/** A test-only table: two kinds whose old files carried no suffix, one with a define that was renamed */
const TABLE = {
  framework: "vscode-svelte",
  modules: ["vscode-svelte/entrypoints"],
  exportForm: {
    ts: "default",
    svelte: "entrypoint"
  },
  config: {
    file: "vscode-svelte.config.ts",
    oldExport: "config"
  },
  kinds: [
    {
      kind: "command",
      oldSuffix: "",
      newSuffix: "command",
      oldDefine: "defineCommand",
      newDefine: "defineCommand"
    },
    {
      kind: "tree-view",
      oldSuffix: "",
      newSuffix: "tree-view",
      oldDefine: "defineTreeDataProvider",
      newDefine: "defineTreeView"
    }
  ],
  cli: {
    bin: "vscode-svelte",
    commands: {},
    scripts: {}
  },
  shortcut: {
    separator: "+",
    modifiers: {},
    keys: {}
  }
};

const FILES = {
  "package.json": '{ "dependencies": { "vscode-svelte": "*" } }',
  "entrypoints/greet.ts":
    'import { defineCommand } from "vscode-svelte/entrypoints";\n\nexport default defineCommand({ id: "greet" });\n',
  "entrypoints/files/index.ts":
    'import { defineTreeDataProvider } from "vscode-svelte/entrypoints";\n\nexport default defineTreeDataProvider({});\n',
  "entrypoints/done.command.ts":
    'import { defineCommand } from "vscode-svelte/entrypoints";\n\nexport default defineCommand({ id: "done" });\n',
  "entrypoints/helper.ts": "export const ANSWER = 42;\n",
  "src/lib/use.ts": 'import greet from "../../entrypoints/greet";\n\nexport { greet };\n'
};

describe("entrypoints whose old form had no kind suffix", () => {
  let app = "";
  let tablePath = "";

  function read(file: string) {
    return readFileSync(path.join(app, file), "utf8");
  }

  before(() => {
    app = mkdtempSync(path.join(tmpdir(), "fw-migrate-unsuffixed-"));
    tablePath = path.join(app, "table.json");
    writeFileSync(tablePath, JSON.stringify(TABLE));
    for (const [file, text] of Object.entries(FILES)) {
      mkdirSync(path.dirname(path.join(app, file)), { recursive: true });
      writeFileSync(path.join(app, file), text);
    }
  });

  after(() => {
    rmSync(app, {
      recursive: true,
      force: true
    });
  });

  it("renames a file and a folder by the define they call, and notes one with no known define", () => {
    const result = migrate({
      appDirectory: app,
      tablePath
    });
    assert.deepEqual(
      result.moves.map(({ from, to }) =>
        `${path.relative(app, from)} -> ${path.relative(app, to)}`.replaceAll("\\", "/")
      ),
      ["entrypoints/files -> entrypoints/files.tree-view", "entrypoints/greet.ts -> entrypoints/greet.command.ts"]
    );
    assert.deepEqual(
      result.findings.map(({ file, line, what }) => `${file}:${line} ${what}`),
      ["entrypoints/helper.ts:1 helper.ts has no kind suffix and calls no define the table knows"]
    );
    applyMigration(result);
    assert.equal(existsSync(path.join(app, "entrypoints/greet.ts")), false);
    assert.match(read("entrypoints/greet.command.ts"), /defineCommand\(\{ id: "greet" \}\)/u);
    assert.match(read("entrypoints/files.tree-view/index.ts"), /export default defineTreeView\(\{\}\)/u);
    assert.match(read("src/lib/use.ts"), /from "\.\.\/\.\.\/entrypoints\/greet\.command"/u);
    assert.equal(read("entrypoints/helper.ts"), FILES["entrypoints/helper.ts"]);
  });

  it("is idempotent", () => {
    const { moves, changes } = migrate({
      appDirectory: app,
      tablePath
    });
    assert.deepEqual(moves, []);
    assert.deepEqual(changes, []);
  });
});
