import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { z } from "zod";

import { nodeProblem, OLDEST_NODE } from "./node-version.ts";

test("only a Node older than the package's own `engines` is a problem", () => {
  const { engines } = z
    .object({ engines: z.object({ node: z.string() }) })
    .parse(JSON.parse(readFileSync("package.json", "utf8")));
  assert.equal(engines.node, `>=${OLDEST_NODE}`);
  for (const version of ["24.5.0", "24.10.1", "26.15.1"]) {
    assert.equal(nodeProblem(version), undefined, version);
  }

  for (const version of ["22.19.0", "24.0.0", "24.4.1"]) {
    assert.match(nodeProblem(version) ?? "", /needs Node 24\.5 or newer/u, version);
  }
});
