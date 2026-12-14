import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { z } from "zod";

import { HostPlace } from "#src/manifest/files.js";
import {
  DEV_HELD_FILE,
  DEV_HOST_SEEN_FILE,
  PLUGIN_XML_FILE,
  USER_CODE_FAILURE,
  USER_CODE_FOLDER
} from "#src/pipeline/host/host-contract.js";
import { LSP_FOLDER } from "#src/shims/lsp.js";
import { TEXTMATE_FOLDER } from "#src/shims/textmate.js";

import { loopArguments } from "./native-loop.ts";

const CONSTANT = /const (\w+): &str = "([^"]*)";/gu;

function read(file: string) {
  return readFileSync(new URL(`../../../tooling/crates/host-hot/${file}`, import.meta.url), "utf8");
}

/** Where the Gradle script `host/gradle/source-sets.gradle.kts` writes the folders the build compiles, which `host-hot` reads. */
const SOURCE_SETS_FILE = "build/hot/source-sets.txt";

test("the native loop's names are the ones this side writes", () => {
  const found = Object.fromEntries(
    [...read("src/contract.rs").matchAll(CONSTANT)].map(([, name, value]) => [name, value])
  );
  assert.deepEqual(found, {
    RESOURCES: HostPlace.RESOURCES,
    APP: HostPlace.APP,
    PLUGIN_XML_FILE,
    TEXTMATE_FOLDER,
    LSP_FOLDER,
    HELD_APP_FILE: DEV_HELD_FILE,
    HOST_SEEN_FILE: DEV_HOST_SEEN_FILE,
    SOURCE_SETS_FILE,
    USER_CODE_FAILURE,
    USER_CODE_FOLDER
  });
});

test("the Gradle script writes the file the native loop reads the source sets from", () => {
  const script = readFileSync(new URL("../../../host/gradle/source-sets.gradle.kts", import.meta.url), "utf8");
  assert.ok(script.includes(SOURCE_SETS_FILE.replace("build/", "")));
});

test("the example report holds the fields the report is written with", () => {
  const source = readFileSync(new URL("./dev-report.ts", import.meta.url), "utf8");
  const written = source.slice(source.indexOf("  return {"), source.indexOf("/** Writes the report"));
  const example = z.record(z.string(), z.unknown()).parse(JSON.parse(read("tests/report.json")));
  for (const field of Object.keys(example)) {
    assert.match(written, new RegExp(`^ {4}${field}\\b`, "mu"), field);
  }

  assert.equal([...written.matchAll(/^ {4}\w+/gmu)].length, Object.keys(example).length);
});

test("the loop is started with the flags of `dev`", () => {
  const values = {
    help: false,
    root: "plugin",
    sandbox: true,
    "dry-run": false,
    dev: false,
    "no-hot-fields": false,
    follow: false,
    json: false,
    all: false,
    open: "app"
  };
  assert.deepEqual(
    loopArguments({
      values,
      cli: "main.js",
      node: "node"
    }),
    ["--node", "node", "--cli", "main.js", "--root", "plugin", "--open", "app", "--sandbox"]
  );
});
