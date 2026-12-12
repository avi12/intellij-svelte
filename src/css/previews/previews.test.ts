import assert from "node:assert/strict";
import test from "node:test";

import { cssCustomValues, cssValuePreviews } from "#src/css/previews/index.js";

const FOREGROUND = "#ffffff";

async function previews({ marked, path = "a.svelte" }: { marked: string; path?: string }) {
  const offset = marked.indexOf("|");
  const result = await cssValuePreviews({
    text: marked.replace("|", ""),
    path,
    offset,
    foreground: FOREGROUND
  });
  return Array.isArray(result)
    ? {
        items: [],
        images: {}
      }
    : result;
}

test("cursor values in a style block each get a picture and enrich the IDE row", async () => {
  const { items, images } = await previews({ marked: "<style>a { cursor: | }</style>" });
  const pointer = items.find(item => item.label === "pointer");
  assert.equal(pointer?.enrich, true);
  assert.ok(pointer?.imageId !== undefined && images[pointer.imageId]?.svg.includes("<svg"));
  for (const { imageId } of items) {
    assert.ok(imageId !== undefined && imageId in images);
  }
});

test("the typed word is replaced, and the word after the caret too", async () => {
  const { items } = await previews({
    marked: ".a { cursor: poi|nter; }",
    path: "a.css"
  });
  assert.deepEqual([items[0]?.replaceStart, items[0]?.replaceEnd], [13, 20]);
});

test("a shorthand offers the pictures of what it takes", async () => {
  const border = await previews({
    marked: ".a { border: 1px sol| }",
    path: "a.css"
  });
  assert.ok(border.items.some(item => item.label === "dashed"));
  const transition = await previews({
    marked: ".a { transition: opacity 1s | }",
    path: "a.css"
  });
  assert.ok(transition.items.some(item => item.label === "ease-in-out"));
});

test("font-family generics are a sample of the font, not an image", async () => {
  const { items } = await previews({ marked: '<div style="font-family: |"></div>' });
  assert.ok(items.length > 0 && items.every(item => item.fontFamily !== undefined && item.imageId === undefined));
});

test("nothing outside a style or for a property with no pictures", async () => {
  assert.deepEqual(await previews({ marked: "<script>const a = { cursor: | }</script>" }), {
    items: [],
    images: {}
  });
  assert.deepEqual(
    await previews({
      marked: ".a { width: | }",
      path: "a.css"
    }),
    {
      items: [],
      images: {}
    }
  );
});

test("no label repeats within a property", async () => {
  for (const marked of ["cursor", "display", "font-weight", "border", "justify-content"]) {
    const { items } = await previews({
      marked: `.a { ${marked}: | }`,
      path: "a.css"
    });
    assert.equal(new Set(items.map(item => item.label)).size, items.length, marked);
  }
});

{
  const data = {
    properties: [
      {
        name: "-app-based-on",
        values: [
          {
            name: "BodyStyle",
            description: "A body"
          },
          { name: "TitleStyle" }
        ]
      }
    ]
  };

  test("offers the declared values of a plugin's property with their documentation", () => {
    const text = "<style>\n  a { -app-based-on: Bo }\n</style>";
    const rows = cssCustomValues({
      text,
      path: "a.svelte",
      offset: text.indexOf("Bo") + 2,
      data
    });
    assert.deepEqual(
      rows.map(({ label }) => label),
      ["BodyStyle", "TitleStyle"]
    );
    assert.match(rows[0]?.documentation ?? "", /A body/u);
    assert.equal(rows[0]?.replaceStart, text.indexOf("Bo"));
  });

  test("offers nothing for a property without declared values or outside style", () => {
    const text = "<style>\n  a { color: }\n</style>";
    assert.deepEqual(
      cssCustomValues({
        text,
        path: "a.svelte",
        offset: text.indexOf("}") - 1,
        data
      }),
      []
    );
    assert.deepEqual(
      cssCustomValues({
        text: "-app-based-on: ",
        path: "a.svelte",
        offset: 14,
        data
      }),
      []
    );
  });
}
