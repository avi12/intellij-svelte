import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, symlinkSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const REPOSITORY = fileURLToPath(new URL("../..", import.meta.url));
const COPIED = ["src", "scripts", "host/src/main/kotlin", "package.json", "tsconfig.json"];

function node({ cwd, args }: { cwd: string; args: string[] }) {
  // `NODE_TEST_CONTEXT` would make an inner test run report to this one instead of failing by its exit code
  const env = {
    ...process.env,
    NODE_TEST_CONTEXT: undefined
  };
  execFileSync(process.execPath, args, {
    cwd,
    env,
    stdio: "pipe"
  });
}

test("a scaffolded area and kind type-check and keep the aggregators and the wire names in step", () => {
  const copy = mkdtempSync(path.join(tmpdir(), "scaffold-"));
  const modules = path.join(copy, "node_modules");
  try {
    for (const entry of COPIED) {
      cpSync(path.join(REPOSITORY, entry), path.join(copy, entry), { recursive: true });
    }

    symlinkSync(path.join(REPOSITORY, "node_modules"), modules, "junction");
    for (const [what, target, ...group] of [
      ["area", "ui/sample-area"],
      ["area", "web/sample-web", "--group", "data"],
      ["area", "editor/sample-editor", "--group", "embeds"],
      ["kind", "views/sample-kind"]
    ]) {
      node({
        cwd: copy,
        args: ["scripts/scaffold/scaffold.ts", what ?? "", target ?? "", ...group, "--root", copy]
      });
    }

    assert.throws(() =>
      node({
        cwd: copy,
        args: ["scripts/scaffold/scaffold.ts", "area", "editor/sample-closed", "--root", copy]
      })
    );

    execFileSync("cargo", ["run", "--quiet", "-p", "codegen", "--", "wire", "--root", copy], {
      cwd: REPOSITORY,
      stdio: "pipe"
    });
    node({
      cwd: copy,
      args: ["node_modules/tsrs/bin/tsrs", "--noEmit"]
    });
    node({
      cwd: copy,
      args: ["--test", "src/protocol/*.test.ts"]
    });
  } finally {
    // The link goes first, so removing the copy can never reach into the repository's own modules
    unlinkSync(modules);
    rmSync(copy, {
      recursive: true,
      force: true
    });
  }
});
