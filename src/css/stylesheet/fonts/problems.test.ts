import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";

import { longs, words } from "./bytes.ts";
import { fontProblem } from "./problems.ts";
import { sfntOf } from "./sfnt.ts";

const TRUE_TYPE = 0x00010000;

let folder = "";

before(() => {
  folder = mkdtempSync(path.join(tmpdir(), "font-problems-"));
});

after(() => {
  rmSync(folder, {
    recursive: true
  });
});

/** What is said of a font that holds these tables. */
function problemOf(tables: Readonly<Record<string, Buffer>>) {
  const file = path.join(folder, "mine.ttf");
  writeFileSync(
    file,
    sfntOf({
      flavor: TRUE_TYPE,
      tables: Object.entries(tables).map(([tag, bytes]) => ({
        tag,
        bytes
      }))
    })
  );
  return fontProblem(file);
}

const flat = Buffer.concat([words([0, 1]), longs([14, 20]), words([1])]);
const gradients = Buffer.concat([words([1, 0]), longs([0, 0]), words([0])]);
const table = words([0, 0]);

test("a font whose letters Java draws is not mentioned", () => {
  assert.equal(problemOf({ glyf: table }), undefined);
  assert.equal(
    problemOf({
      glyf: table,
      fvar: table,
      gvar: table
    }),
    undefined
  );
  assert.equal(
    problemOf({
      glyf: table,
      COLR: flat,
      "SVG ": table
    }),
    undefined
  );
  assert.equal(fontProblem("picture.png"), undefined);
});

test("a font Java draws in part is named with what to ship instead", () => {
  assert.match(
    problemOf({ sbix: table }) ?? "",
    /^mine\.ttf: its letters are pictures of pixels \(sbix\).*COLR version 0/u
  );
  assert.match(
    problemOf({
      "SVG ": table,
      glyf: table
    }) ?? "",
    /SVG drawings/u
  );
  assert.match(
    problemOf({
      glyf: table,
      COLR: gradients
    }) ?? "",
    /gradients \(COLR version 1\)/u
  );
  assert.match(
    problemOf({
      CFF2: table,
      fvar: table
    }) ?? "",
    /TrueType build/u
  );
});

test("a file that is no font is said to be none", () => {
  const file = path.join(folder, "broken.woff2");
  writeFileSync(file, "wOF2 and no more");
  assert.match(fontProblem(file) ?? "", /^broken\.woff2 cannot be read as a font/u);
});
