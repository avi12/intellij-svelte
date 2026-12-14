import assert from "node:assert/strict";
import { test } from "node:test";

import { EditorMessageType } from "#src/protocol/areas/editor/editor.js";
import type { AddHighlighters } from "#src/protocol/areas/editor/markers/decorations.js";
import { DecorationsMessageType } from "#src/protocol/areas/editor/markers/decorations.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { parseLcov, showCoverage } from "./coverage.ts";

const REPORT = "TN:\nSF:src/a.ts\nDA:1,2\nDA:2,1\nDA:3,0\nDA:5,4\nBRDA:5,0,1,0\nend_of_record\n";

test("an LCOV report is read with lines from zero", () => {
  const [file] = parseLcov(REPORT);
  assert.equal(file?.path, "src/a.ts");
  assert.deepEqual(file.lines[0], {
    line: 0,
    hits: 2
  });
  assert.deepEqual(file.lines[3], {
    line: 4,
    hits: 4,
    isPartial: true
  });
});

test("coverage paints merged ranges and replaces what was painted before", async () => {
  const { host, stop } = await createFakeIde();
  const added: AddHighlighters[] = [];
  const removed: number[] = [];
  host.onMessage(EditorMessageType.READ_PROJECT_INFO, () => ({
    name: "p",
    basePath: "/p"
  }));
  host.onMessage(DecorationsMessageType.ADD_HIGHLIGHTERS, ({ data }) => {
    added.push(data);
    return { highlighterId: added.length };
  });
  host.onMessage(DecorationsMessageType.REMOVE_HIGHLIGHTERS, ({ data: { highlighterId } }) => {
    removed.push(highlighterId);
  });

  const summary = await showCoverage(parseLcov(REPORT));
  assert.equal(summary.percent, 75);
  assert.deepEqual(summary.failed, []);
  assert.deepEqual(
    added.map(({ path, ranges }) => [path, ranges]),
    [
      [
        "/p/src/a.ts",
        [
          {
            startLine: 0,
            endLine: 1
          }
        ]
      ],
      [
        "/p/src/a.ts",
        [
          {
            startLine: 2,
            endLine: 2
          }
        ]
      ],
      [
        "/p/src/a.ts",
        [
          {
            startLine: 4,
            endLine: 4
          }
        ]
      ]
    ]
  );

  await showCoverage([]);
  assert.deepEqual(
    removed.toSorted((first, second) => first - second),
    [1, 2, 3]
  );
  await stop();
});
