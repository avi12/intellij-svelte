import assert from "node:assert/strict";
import { test } from "node:test";

import { shareImages } from "#src/app/features/language/completion/completion-images.js";
import { completionResultSchema } from "#src/protocol/areas/language/completion/completion.js";

import { imageSchema } from "./image.ts";

const SVG_URI = `data:image/svg+xml;base64,${Buffer.from("<svg/>").toString("base64")}`;

test("a glyph is a font, a code point and an optional color", () => {
  const glyph = {
    glyph: {
      fontFamily: "Segoe Fluent Icons",
      codePoint: 0xe7_00,
      color: "#ff0000"
    }
  };
  assert.deepEqual(imageSchema.parse(glyph), glyph);
  assert.equal(
    imageSchema.safeParse({
      glyph: {
        fontFamily: "X",
        codePoint: 0x11_00_00
      }
    }).success,
    false
  );
  assert.equal(
    imageSchema.safeParse({
      glyph: {
        codePoint: 1
      }
    }).success,
    false
  );
  assert.equal(
    imageSchema.safeParse({
      glyph: {
        fontFamily: "X",
        codePoint: 1,
        color: "red"
      }
    }).success,
    false
  );
});

test("a text picture names its text and font", () => {
  assert.deepEqual(
    imageSchema.parse({
      text: "4.5:1",
      fontFamily: "Inter"
    }),
    {
      text: "4.5:1",
      fontFamily: "Inter"
    }
  );
  assert.equal(imageSchema.safeParse({ text: "4.5:1" }).success, false);
});

test("a data URI becomes SVG source or raster bytes the IDE decodes by what they are", () => {
  assert.deepEqual(imageSchema.parse({ dataUri: SVG_URI }), { svg: "<svg/>" });
  assert.deepEqual(imageSchema.parse({ dataUri: "data:image/webp;base64,UklGRg==" }), { png: "UklGRg==" });
  assert.equal(imageSchema.safeParse({ dataUri: "data:text/plain;base64,AAAA" }).success, false);
  assert.equal(imageSchema.safeParse({ dataUri: "https://example.com/a.png" }).success, false);
});

test("a completion row keeps sortText and a glyph inline, while a shared SVG goes by id", () => {
  const svg = { svg: "<svg/>" };
  const result = completionResultSchema.parse([
    {
      label: "a",
      sortText: "2",
      image: {
        glyph: {
          fontFamily: "F",
          codePoint: 1
        }
      }
    },
    {
      label: "b",
      sortText: "1",
      image: svg
    },
    {
      label: "c",
      image: svg
    }
  ]);
  const { items, images } = shareImages({
    items: Array.isArray(result) ? result : result.items,
    images: {}
  });
  assert.equal(items[0]?.sortText, "2");
  const [first] = items;
  assert.deepEqual(first !== undefined && "image" in first ? first.image : undefined, {
    glyph: {
      fontFamily: "F",
      codePoint: 1
    }
  });
  assert.equal(items[0]?.imageId, undefined);
  assert.equal(items[1]?.imageId, items[2]?.imageId);
  assert.deepEqual(Object.values(images), [svg]);
});

const BASE = {
  text: "A",
  fontFamily: "Inter"
};

function parseText(extra: object) {
  return imageSchema.safeParse({
    ...BASE,
    ...extra
  });
}

function issuesOf(extra: object) {
  return JSON.stringify(parseText(extra).error?.issues);
}

test("a text picture takes fontWeight, fontStyle and textDecoration, the weight as a number", () => {
  const given = {
    fontWeight: "bold",
    fontStyle: "italic",
    textDecoration: "underline"
  };
  const expected = {
    ...BASE,
    ...given,
    fontWeight: 700
  };
  assert.deepEqual(parseText(given).data, expected);
  assert.deepEqual(parseText({ fontWeight: "normal" }).data, {
    ...BASE,
    fontWeight: 400
  });
  assert.equal(parseText({ fontWeight: 300 }).success, true);
});

test("a wrong fontWeight, fontStyle or textDecoration names the key and the allowed values", () => {
  assert.match(issuesOf({ fontWeight: 450 }), /fontWeight is 100/u);
  assert.match(issuesOf({ fontWeight: "heavy" }), /fontWeight is 100/u);
  assert.match(issuesOf({ fontStyle: "slanted" }), /fontStyle is .+normal/u);
  assert.match(issuesOf({ textDecoration: "overline" }), /textDecoration is .+none/u);
});

test("a glyph takes weight and style but no decoration", () => {
  const glyph = {
    fontFamily: "Inter",
    codePoint: 0x61,
    fontWeight: "bold",
    fontStyle: "italic"
  };
  const expected = {
    glyph: {
      ...glyph,
      fontWeight: 700
    }
  };
  assert.deepEqual(imageSchema.parse({ glyph }), expected);
  assert.equal(
    imageSchema.safeParse({
      glyph: {
        ...glyph,
        textDecoration: "underline"
      }
    }).success,
    false
  );
});
