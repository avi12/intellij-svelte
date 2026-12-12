import assert from "node:assert/strict";
import { test } from "node:test";

import { withAddedKeys } from "./values.ts";

test("restored state gains the keys an edit added, and keeps what the user removed", () => {
  const restored = withAddedKeys({
    kept: {
      typed: "hello",
      panes: {
        left: 2
      }
    },
    before: {
      typed: "",
      removed: 1,
      panes: {
        left: 0
      }
    },
    after: {
      typed: "",
      removed: 1,
      panes: {
        left: 0,
        right: 0
      },
      added: []
    }
  });

  assert.deepEqual(restored, {
    typed: "hello",
    panes: {
      left: 2,
      right: 0
    },
    added: []
  });
});
