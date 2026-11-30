import assert from "node:assert/strict";
import { test } from "node:test";

import { matchRanges, offsetAt, positionAt, wordAt } from "./text.ts";

const TEXT = "one two\nthree\n\nfour";

test("matchRanges finds every match with its range, captures and named groups, whatever the flags", () => {
  assert.deepEqual(
    matchRanges({
      text: "a #ff0000 b #00FF00",
      pattern: /#(?<hex>[0-9a-f]{2})([0-9a-f]{4})/iu
    }),
    [
      {
        start: 2,
        end: 9,
        text: "#ff0000",
        captures: ["ff", "0000"],
        groups: {
          hex: "ff"
        }
      },
      {
        start: 12,
        end: 19,
        text: "#00FF00",
        captures: ["00", "FF00"],
        groups: {
          hex: "00"
        }
      }
    ]
  );
  assert.deepEqual(
    matchRanges({
      text: "none",
      pattern: /x/gu
    }),
    []
  );
});

test("positionAt and offsetAt are each other's inverse", () => {
  for (const offset of [0, 3, 7, 8, 13, 14, 15, TEXT.length]) {
    const position = positionAt({
      text: TEXT,
      offset
    });
    assert.equal(
      offsetAt({
        text: TEXT,
        ...position
      }),
      offset
    );
  }

  assert.deepEqual(
    positionAt({
      text: TEXT,
      offset: 10
    }),
    {
      line: 1,
      column: 2
    }
  );
});

test("offsetAt clamps a column to its line and a line to the text", () => {
  assert.equal(
    offsetAt({
      text: TEXT,
      line: 0,
      column: 99
    }),
    7
  );
  assert.equal(
    offsetAt({
      text: TEXT,
      line: 9
    }),
    TEXT.length
  );
  assert.equal(
    offsetAt({
      text: TEXT,
      line: 1
    }),
    8
  );
});

test("wordAt finds the word an offset is in or touches, and nothing between words", () => {
  const two = {
    start: 4,
    end: 7,
    text: "two"
  };
  for (const offset of [4, 5, 7]) {
    assert.deepEqual(
      wordAt({
        text: TEXT,
        offset
      }),
      two
    );
  }

  assert.equal(
    wordAt({
      text: TEXT,
      offset: 14
    }),
    null
  );
  assert.equal(
    wordAt({
      text: "a  b",
      offset: 2
    }),
    null
  );
});
