import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";

import { classify } from "./discover.ts";
import { actionKind } from "./kinds/actions/action.ts";
import { backgroundKind } from "./kinds/background.ts";
import { toolWindowKind } from "./kinds/views/tool-window.ts";

test("a file is classified by the suffix before its extension", () => {
  assert.deepEqual(
    classify({
      entryName: "todo.toolwindow.svelte",
      isDirectory: false
    }),
    {
      kind: toolWindowKind.kind,
      name: "todo",
      relativeFile: "todo.toolwindow.svelte"
    }
  );
  assert.deepEqual(
    classify({
      entryName: "insert-todos.action.ts",
      isDirectory: false
    }),
    {
      kind: actionKind.kind,
      name: "insert-todos",
      relativeFile: "insert-todos.action.ts"
    }
  );
  assert.deepEqual(
    classify({
      entryName: "background.ts",
      isDirectory: false
    }),
    {
      kind: backgroundKind.kind,
      name: "background",
      relativeFile: "background.ts"
    }
  );
});

test("a folder named without the extension points at its index file", () => {
  assert.deepEqual(
    classify({
      entryName: "todo.toolwindow",
      isDirectory: true
    }),
    {
      kind: toolWindowKind.kind,
      name: "todo",
      relativeFile: path.join("todo.toolwindow", "index.svelte")
    }
  );
  assert.deepEqual(
    classify({
      entryName: "greet.action",
      isDirectory: true
    }),
    {
      kind: actionKind.kind,
      name: "greet",
      relativeFile: path.join("greet.action", "index.ts")
    }
  );
  assert.deepEqual(
    classify({
      entryName: "background",
      isDirectory: true
    }),
    {
      kind: backgroundKind.kind,
      name: "background",
      relativeFile: path.join("background", "index.ts")
    }
  );
});

test("a name of no kind, or of a kind in the wrong form, is not an entrypoint", () => {
  const others = [
    {
      entryName: "helpers.ts",
      isDirectory: false
    },
    {
      entryName: "todo.toolwindow.ts",
      isDirectory: false
    },
    {
      entryName: "todo.toolwindow",
      isDirectory: false
    },
    {
      entryName: "todo.toolwindow.svelte",
      isDirectory: true
    },
    {
      entryName: "greet.action.svelte",
      isDirectory: false
    },
    {
      entryName: "other.background.ts",
      isDirectory: false
    }
  ];
  for (const entry of others) {
    assert.equal(classify(entry), null, entry.entryName);
  }
});
