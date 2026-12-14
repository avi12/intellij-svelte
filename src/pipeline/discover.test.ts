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
      entryName: "todo.panel.svelte",
      isDirectory: false
    }),
    {
      kind: toolWindowKind.kind,
      name: "todo",
      relativeFile: "todo.panel.svelte"
    }
  );
  assert.deepEqual(
    classify({
      entryName: "insert-todos.command.ts",
      isDirectory: false
    }),
    {
      kind: actionKind.kind,
      name: "insert-todos",
      relativeFile: "insert-todos.command.ts"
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
      entryName: "todo.panel",
      isDirectory: true
    }),
    {
      kind: toolWindowKind.kind,
      name: "todo",
      relativeFile: path.join("todo.panel", "index.svelte")
    }
  );
  assert.deepEqual(
    classify({
      entryName: "greet.command",
      isDirectory: true
    }),
    {
      kind: actionKind.kind,
      name: "greet",
      relativeFile: path.join("greet.command", "index.ts")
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
      entryName: "todo.panel.ts",
      isDirectory: false
    },
    {
      entryName: "todo.toolwindow",
      isDirectory: false
    },
    {
      entryName: "todo.panel.svelte",
      isDirectory: true
    },
    {
      entryName: "greet.command.svelte",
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

test("an old suffix is read as the new one and says what it is now", () => {
  assert.deepEqual(
    classify({
      entryName: "greet.action.ts",
      isDirectory: false
    }),
    {
      kind: actionKind.kind,
      name: "greet",
      relativeFile: "greet.action.ts",
      renamedTo: "greet.command.ts"
    }
  );
});
