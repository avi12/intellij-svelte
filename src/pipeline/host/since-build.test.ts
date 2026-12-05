import assert from "node:assert/strict";
import { glob, readFile } from "node:fs/promises";
import { test } from "node:test";

// The host compiles against whatever IDE builds the plugin, which may be newer than the manifest's since-build
test("the host reaches FileEditorManager as a service, which older IDE builds have too", async () => {
  const offenders: string[] = [];
  for await (const file of glob("host/src/*/kotlin/**/*.kt")) {
    const text = await readFile(file, "utf8");
    // A class in Java before build 263: compiled against 263 this reads a Companion field 262 does not have
    if (text.includes("FileEditorManager.getInstance(")) {
      offenders.push(file);
    }
  }

  assert.deepEqual(offenders, [], "use project.service<FileEditorManager>()");
});
