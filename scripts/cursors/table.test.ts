import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { CURSOR_FILE, cursorTable } from "./table.ts";

const HOST_KINDS = "host/src/main/kotlin/com/avi12/intellijsvelte/ui/style/cursor/CursorKind.kt";
const DRAWN_KIND = /"(?<keyword>[a-z-]+)", Cursor\.\w+, HotSpot\.\w+/gu;
const EVERY_KIND = /^ {2}[A-Z_]+\("(?<keyword>[a-z-]+)", Cursor/gmu;

function keywordsOf(pattern: RegExp) {
  return [...readFileSync(HOST_KINDS, "utf8").matchAll(pattern)].flatMap(match => match.groups?.["keyword"] ?? []);
}

test("the host's cursors are the drawings of the CSS completion (bun run gen:cursors)", () => {
  assert.equal(readFileSync(CURSOR_FILE, "utf8"), cursorTable());
});

test("every cursor the host draws has a drawing, and every keyword with one is a cursor of the host", () => {
  const drawn = Object.keys(JSON.parse(cursorTable()));
  assert.deepEqual(
    keywordsOf(DRAWN_KIND).filter(keyword => !drawn.includes(keyword)),
    []
  );
  assert.deepEqual(
    drawn.filter(keyword => !keywordsOf(EVERY_KIND).includes(keyword)),
    []
  );
});
