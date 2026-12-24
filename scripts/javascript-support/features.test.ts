import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { z } from "zod";

import { Decision, decisions, unansweredKeys, unknownNames } from "./decide.ts";
import { installedWebFeatures, readFeatures } from "./features/features.ts";
import { PAGE_FILE, supportPage } from "./page.ts";
import { FRAMEWORK_ROOT } from "./paths/project.ts";

const manifestSchema = z.object({ engines: z.object({ node: z.string() }) });

function undecided() {
  const { proposals, webFeatures } = decisions();
  return [...proposals, ...webFeatures]
    .filter(({ decision }) => decision === Decision.UNDECIDED)
    .map(({ name }) => name);
}

test("every finished feature of the language is in a table, in Node or has a reason", () => {
  assert.deepEqual(undecided(), [], "add it to scripts/javascript-support/syntax or built-ins");
  assert.deepEqual(unknownNames(), [], "no list has these names");
});

test("every built-in the oldest supported Node lacks is answered for", () => {
  assert.deepEqual(unansweredKeys(), []);
});

test("the committed list is that of the installed web-features and of the oldest supported Node", () => {
  const { sources, webFeatures, node } = readFeatures();
  const installed = installedWebFeatures();
  const refresh = "run bun run gen:javascript-features, with --node when the oldest Node is another one";
  assert.equal(sources.webFeatures, installed.version, refresh);
  assert.deepEqual(
    webFeatures.map(({ id }) => id),
    installed.features.map(({ id }) => id),
    refresh
  );
  const manifest = manifestSchema.parse(JSON.parse(readFileSync(path.join(FRAMEWORK_ROOT, "package.json"), "utf8")));
  assert.equal(manifest.engines.node, `>=${node.version.replace(/\.0$/u, "")}`, refresh);
});

test("the page says what the tables say", () => {
  const page = readFileSync(path.join(FRAMEWORK_ROOT, PAGE_FILE), "utf8").replaceAll("\r\n", "\n");
  assert.equal(page, supportPage(), "run bun run gen:javascript-support");
});
