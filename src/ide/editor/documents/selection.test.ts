import assert from "node:assert/strict";
import { test } from "node:test";

import { atReference, selectionOf } from "./selection.ts";

const TEXT = "one\ntwo\nthree\nfour\n";

function editorOf({ start, end, path = "/work/app/src/a.ts" }: { start: number; end: number; path?: string | null }) {
  return {
    path,
    text: TEXT,
    selectedText: TEXT.slice(start, end),
    selectionStart: start,
    selectionEnd: end,
    line: 0,
    column: 0
  };
}

test("a selection over lines names them from 1, from the project's folder", () => {
  const selection = selectionOf({
    editor: editorOf({
      start: 4,
      end: 11
    }),
    basePath: "/work/app"
  });
  assert.equal(selection?.relativePath, "src/a.ts");
  assert.equal(selection?.startLine, 2);
  assert.equal(selection?.endLine, 3);
  assert.equal(selection && atReference(selection), "@src/a.ts#L2-3");
});

test("whole lines selected up to the next line's start stop on the last selected one", () => {
  const selection = selectionOf({
    editor: editorOf({
      start: 4,
      end: 14
    }),
    basePath: "/work/app"
  });
  assert.equal(selection && atReference(selection), "@src/a.ts#L2-3");
});

test("one line is #L<n>, no selection is the bare file, a file outside the project keeps its absolute path", () => {
  const one = selectionOf({
    editor: editorOf({
      start: 0,
      end: 2
    }),
    basePath: "/work/app"
  });
  assert.equal(one && atReference(one), "@src/a.ts#L1");
  const none = selectionOf({
    editor: editorOf({
      start: 5,
      end: 5
    }),
    basePath: "/work/app"
  });
  assert.equal(none && atReference(none), "@src/a.ts");
  const outside = selectionOf({
    editor: editorOf({
      start: 0,
      end: 2,
      path: "C:\\other\\b.ts"
    }),
    basePath: "/work/app"
  });
  assert.equal(outside?.relativePath, "C:/other/b.ts");
});

test("an editor that shows no file has no selection to name", () => {
  assert.equal(
    selectionOf({
      editor: editorOf({
        start: 0,
        end: 0,
        path: null
      }),
      basePath: "/work/app"
    }),
    undefined
  );
});
