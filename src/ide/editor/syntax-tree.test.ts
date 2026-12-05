import assert from "node:assert/strict";
import { test } from "node:test";

import { insertAfterNode, insertBeforeNode, replaceNode } from "./syntax-tree.ts";

const NODE = {
  start: 2,
  end: 5
};

test("the node edits replace a node's range or insert at one of its ends", () => {
  assert.deepEqual(
    replaceNode({
      node: NODE,
      text: "x"
    }),
    {
      start: 2,
      end: 5,
      text: "x"
    }
  );
  assert.deepEqual(
    insertBeforeNode({
      node: NODE,
      text: "x"
    }),
    {
      start: 2,
      end: 2,
      text: "x"
    }
  );
  assert.deepEqual(
    insertAfterNode({
      node: NODE,
      text: "x"
    }),
    {
      start: 5,
      end: 5,
      text: "x"
    }
  );
});
