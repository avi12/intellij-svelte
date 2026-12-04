import assert from "node:assert/strict";
import { test } from "node:test";

import { parseBundledUiKeys, parseSchemeKeys, parseUiMetadata, parseWildcardKeys } from "./theme-keys-source.ts";

test("the IDE's files give the ui keys, the scheme keys and the wildcard keys", () => {
  assert.deepEqual(parseUiMetadata('{ "ui": [{ "key": "A.b", "description": "d" }, { "key": "C.d" }] }'), [
    {
      key: "A.b",
      description: "d"
    },
    { key: "C.d" }
  ]);
  assert.deepEqual(
    parseBundledUiKeys(['{ "ui": { "*": { "x": 1 }, "A": { "b": "#fff", "c": { "d": 1 } }, "E.f": 2 } }']),
    ["E.f", "A.b", "A.c.d"]
  );
  assert.deepEqual(parseWildcardKeys(['{ "ui": { "*": { "background": "#fff" } } }', "{}"]), ["background"]);
  assert.deepEqual(
    parseSchemeKeys(
      `<component><scheme name="Default"><colors><option name="CARET_COLOR" value="0"/></colors>
      <attributes><option name="DEFAULT_KEYWORD"><value><option name="FOREGROUND" value="000080"/></value></option>
      <option name="DEFAULT_STRING" baseAttributes="DEFAULT_KEYWORD"/></attributes></scheme></component>`
    ),
    {
      colors: ["CARET_COLOR"],
      attributes: ["DEFAULT_KEYWORD", "DEFAULT_STRING"]
    }
  );
});
