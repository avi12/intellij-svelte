import assert from "node:assert/strict";
import { test } from "node:test";

import { appendMissing, entriesOf, envAccessAt, missingFrom, shownValue } from "./dotenv.ts";

const EXAMPLE = "# database\nDATABASE_URL=postgres://localhost\nexport PORT = 3000\n";

test("entriesOf reads assignments and skips comments", () => {
  assert.deepEqual(entriesOf(EXAMPLE), [
    {
      key: "DATABASE_URL",
      value: "postgres://localhost"
    },
    {
      key: "PORT",
      value: "3000"
    }
  ]);
});

test("missingFrom lists what the file does not set", () => {
  const missing = missingFrom({
    text: "PORT=1\n",
    example: EXAMPLE
  });
  assert.deepEqual(
    missing.map(({ key }) => key),
    ["DATABASE_URL"]
  );
});

test("appendMissing starts a new line when the file has none", () => {
  const edit = appendMissing({
    text: "PORT=1",
    example: EXAMPLE
  });
  assert.equal(edit.text, "\nDATABASE_URL=postgres://localhost\n");
});

test("shownValue masks only what has a value", () => {
  const empty = shownValue({
    value: "",
    isMasked: true
  });
  const secret = shownValue({
    value: "secret",
    isMasked: true
  });
  assert.equal(empty, "");
  assert.notEqual(secret, "secret");
});

test("envAccessAt finds the name under the caret", () => {
  const text = "const port = process.env.PORT;";
  const inside = envAccessAt({
    text,
    offset: text.indexOf("PORT") + 1
  });
  const outside = envAccessAt({
    text,
    offset: 0
  });
  assert.equal(inside?.key, "PORT");
  assert.equal(outside, null);
});
