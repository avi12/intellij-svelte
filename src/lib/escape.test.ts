import assert from "node:assert/strict";
import { test } from "node:test";

import { escapeMarkup } from "#src/lib/escape.js";

test("escapeMarkup escapes the four characters that break text or a double-quoted attribute", () => {
  assert.equal(escapeMarkup(`a & b < c > d "e"`), "a &amp; b &lt; c &gt; d &quot;e&quot;");
});

test("escapeMarkup leaves text with nothing to escape as it is", () => {
  assert.equal(escapeMarkup("plain text, it's fine"), "plain text, it's fine");
});
