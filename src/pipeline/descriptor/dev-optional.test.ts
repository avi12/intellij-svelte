import assert from "node:assert/strict";
import { test } from "node:test";

import { withOptionalDependencies } from "./dev-descriptor.ts";

test("a development descriptor is the same with and without a check-in handler's dependency", () => {
  const without = "<idea-plugin>\n  <id>a</id>\n</idea-plugin>\n";
  const needed = "<idea-plugin>\n  <id>a</id>\n  <depends>com.intellij.modules.vcs</depends>\n</idea-plugin>\n";
  const [first, second] = [without, needed].map(pluginXml =>
    withOptionalDependencies({
      pluginXml,
      plugins: []
    })
  );
  assert.equal(first, second);
  assert.match(first ?? "", /<depends optional="true"[^>]*>com\.intellij\.modules\.vcs<\/depends>/u);
});

test("a development descriptor has no product-descriptor, so editing it changes nothing in the jar", () => {
  const sold =
    '<idea-plugin>\n  <product-descriptor code="PX" release-date="20260101" release-version="1"/>\n</idea-plugin>\n';
  assert.doesNotMatch(
    withOptionalDependencies({
      pluginXml: sold,
      plugins: []
    }),
    /product-descriptor/u
  );
});
