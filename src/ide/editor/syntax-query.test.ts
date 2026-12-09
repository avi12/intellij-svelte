import assert from "node:assert/strict";
import { test } from "node:test";

import type { SyntaxNode } from "#src/protocol/areas/editor/syntax-tree.js";

import { querySelector, querySelectorAll, WalkAction, walkSyntaxTree } from "./syntax-query.ts";

function node({ type, name, children = [] }: { type: string; name?: string; children?: SyntaxNode[] }) {
  const made: SyntaxNode = {
    type,
    start: 0,
    end: 0,
    error: null,
    children,
    ...(name === undefined ? {} : { name })
  };
  return made;
}

const TREE = node({
  type: "file",
  children: [
    node({
      type: "class",
      name: "App",
      children: [
        node({
          type: "method",
          name: "main",
          children: [node({ type: "name" })]
        }),
        node({
          type: "block",
          children: [
            node({
              type: "method",
              name: "inner"
            })
          ]
        })
      ]
    }),
    node({
      type: "method",
      name: "main"
    }),
    node({ type: "JSON object" })
  ]
});

function namesOf(selector: string) {
  return querySelectorAll({
    node: TREE,
    selector
  }).map(found => found.name ?? found.type);
}

test("selectors match types, descendants, children, attributes and alternatives", () => {
  assert.deepEqual(namesOf("method"), ["main", "inner", "main"]);
  assert.deepEqual(namesOf("class method"), ["main", "inner"]);
  assert.deepEqual(namesOf("class > method"), ["main"]);
  assert.deepEqual(namesOf("method[name=main]"), ["main", "main"]);
  assert.deepEqual(namesOf("class[name='App'] block > method"), ["inner"]);
  assert.deepEqual(namesOf('name, "JSON object"'), ["name", "JSON object"]);
  assert.deepEqual(namesOf("file > [name]"), ["App", "main"]);
  assert.equal(
    querySelector({
      node: TREE,
      selector: "interface"
    }),
    null
  );
});

test("a selector that cannot be read names itself", () => {
  for (const selector of ["", "a >", "> a", "a,,b", "a[size=1]", "a["]) {
    assert.throws(() => namesOf(selector), Error, selector);
  }
});

test("a walk visits in text order and honors skip and stop", () => {
  const seen: string[] = [];
  walkSyntaxTree({
    node: TREE,
    visitors: {
      class: () => WalkAction.SKIP,
      ["*"]({ type }, { parent }) {
        seen.push(`${parent?.type ?? ""}/${type}`);
      },
      method: () => WalkAction.STOP
    }
  });
  assert.deepEqual(seen, ["/file", "file/class", "file/method"]);
});
