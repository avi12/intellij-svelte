import assert from "node:assert/strict";
import { test } from "node:test";

import { cssCustomValues } from "#src/css/previews/custom/custom-values.js";

test("cssCustomValues escapes a quote in a link's URL, so it cannot leave the href attribute", () => {
  const text = "a { my-mode: ";
  const rows = cssCustomValues({
    text,
    path: "app.css",
    offset: text.length,
    data: {
      properties: [
        {
          name: "my-mode",
          values: [
            {
              name: "fast",
              description: "a < b"
            }
          ]
        }
      ]
    },
    links: () => [
      {
        url: 'https://example.com/?q="x" onclick="y',
        label: "Docs"
      }
    ]
  });
  assert.equal(
    rows[0]?.documentation,
    '<p>a &lt; b</p><p><a href="https://example.com/?q=&quot;x&quot; onclick=&quot;y">Docs</a></p>'
  );
});
