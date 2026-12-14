import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { applyMigration } from "#migrate/apply.js";
import { run } from "#migrate/main.js";
import { migrate } from "#migrate/migrate.js";
import { extractTxtar, packTxtar } from "#migrate/txtar.js";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const TABLE = fileURLToPath(new URL("../../../src/migrations/migrations.json", import.meta.url));
const INPUT = path.join(ROOT, "fixtures/plugin.input.txtar");
const EXPECTED = path.join(ROOT, "fixtures/plugin.expected.txtar");

/** The expected archive minus its leading comment */
function expectedFiles() {
  const text = readFileSync(EXPECTED, "utf8").replaceAll("\r\n", "\n");
  return text.slice(text.indexOf("-- "));
}

describe("svelte-fw-migrate on the fixture plugin", () => {
  let app = "";

  before(() => {
    app = mkdtempSync(path.join(tmpdir(), "fw-migrate-"));
    extractTxtar({
      archive: INPUT,
      directory: app
    });
  });

  after(() => {
    rmSync(app, {
      recursive: true,
      force: true
    });
  });

  it("reports what it cannot do as file:line, what, how to fix", () => {
    const { findings } = migrate({
      appDirectory: app,
      tablePath: TABLE
    });
    const shown = findings.map(({ file, line, what }) => `${file}:${line} ${what}`);
    assert.deepEqual(shown, [
      "src/entrypoints/keys.action.ts:5 shortcut is not a string literal",
      "src/entrypoints/twice.action.ts:4 2 define exports in one entrypoint (first, second)",
      "src/lib/shadow.ts:1 ToolWindowAnchor is also declared in this file, so its uses were not renamed"
    ]);
  });

  it("exits 1 under --check while anything is left", () => {
    assert.equal(run([app, "--table", TABLE, "--check"]), 1);
  });

  it("writes every pass: moves, renames, export form, option keys, config and scripts", () => {
    applyMigration(
      migrate({
        appDirectory: app,
        tablePath: TABLE
      })
    );
    assert.equal(packTxtar(app), expectedFiles());
  });

  it("changes nothing on a second run and reports only the sites left by hand", () => {
    const { moves, changes, findings } = migrate({
      appDirectory: app,
      tablePath: TABLE
    });
    assert.deepEqual(moves, []);
    assert.deepEqual(changes, []);
    assert.equal(findings.length, 2);
  });
});
