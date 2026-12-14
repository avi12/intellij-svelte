import assert from "node:assert/strict";
import { test } from "node:test";

import type { LineMarker } from "#src/ide/editor/gutter/line-marker.js";
import { attributeValues } from "#src/language/value-pictures/attribute-values.js";
import { defineValuePictures } from "#src/language/value-pictures/value-pictures.js";

const FILL =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="currentColor"/></svg>';
const NONE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect x="6" y="6" width="4" height="4" fill="currentColor"/></svg>';
const STRETCH: Readonly<
  Record<
    string,
    {
      svg: string;
      url?: string;
    }
  >
> = {
  Fill: {
    svg: FILL,
    url: "https://learn.microsoft.com/stretch#fill"
  },
  None: {
    svg: NONE
  }
};

const pictures = defineValuePictures({
  filePatterns: ["*.svelte"],
  picture: ({ attribute, value }) => (attribute === "stretch" ? STRETCH[value] : undefined),
  values: ({ attribute }) => (attribute === "stretch" ? Object.keys(STRETCH) : [])
});

const TEXT = `<script>const a = '<Image stretch="Fill">';</script>\n<Image stretch="Fill" alt='x' />\n<Image stretch="None" {other} />`;
const FILL_AT = TEXT.indexOf('stretch="Fill" alt') + 'stretch="'.length;

test("attribute values are found in start tags with their ranges, never in a script", () => {
  const found = attributeValues(TEXT);
  assert.deepEqual(
    found.map(({ attribute, value }) => `${attribute}=${value}`),
    ["stretch=Fill", "alt=x", "stretch=None"]
  );
  const [first] = found;
  assert.equal(TEXT.slice(first?.start, first?.end), "Fill");
});

test("the hover, the completion row and the gutter show one page for a value", () => {
  const hover = pictures.hover.run({
    text: TEXT,
    offset: FILL_AT + 1
  });
  assert.equal(hover?.start, FILL_AT);
  assert.equal(hover?.end, FILL_AT + "Fill".length);
  assert.ok(hover?.html.includes("data:image/svg+xml;base64,"));
  assert.ok(hover?.html.includes('href="https://learn.microsoft.com/stretch#fill"'));

  const rows = pictures.completion.run({
    text: TEXT,
    offset: FILL_AT
  });
  assert.deepEqual(
    rows.map(row => row.label),
    ["Fill", "None"]
  );
  assert.equal(rows[0]?.documentation, hover?.html);
  assert.deepEqual(rows[0]?.image, { svg: FILL });
  assert.equal(rows[0]?.replaceStart, FILL_AT);

  // The markers are line markers as defineMarkers takes them: a type error here otherwise
  const markers = pictures.markers.run({ text: TEXT }) satisfies readonly LineMarker[];
  assert.deepEqual(
    markers.map(marker => marker.icon.svg),
    [FILL, NONE]
  );
  assert.equal(markers[0]?.popup, hover?.html);
});

test("a value or an attribute without a picture shows nothing", () => {
  const altAt = TEXT.indexOf("'x'") + 1;
  assert.equal(
    pictures.hover.run({
      text: TEXT,
      offset: altAt
    }),
    null
  );
  assert.deepEqual(
    pictures.completion.run({
      text: TEXT,
      offset: altAt
    }),
    []
  );
  assert.equal(
    pictures.pageAt({
      text: '<Image stretch="Odd">',
      offset: 16
    }),
    undefined
  );
});

test("a value without a picture is listed text-only: a row and a hover page, no icon and no gutter mark", () => {
  const words = defineValuePictures({
    filePatterns: ["*.svelte"],
    picture: ({ value }) =>
      value === "Fill"
        ? { svg: FILL }
        : {
            description: "Keeps the size.",
            url: "https://learn.microsoft.com/stretch#none"
          },
    values: () => ["Fill", "None"]
  });
  const text = '<Image stretch="Fill" />\n<Image stretch="None" />';
  const noneAt = text.indexOf("None");
  const rows = words.completion.run({
    text,
    offset: noneAt
  });
  assert.deepEqual(
    rows.map(row => row.label),
    ["Fill", "None"]
  );
  assert.deepEqual(rows[0]?.image, { svg: FILL });
  assert.equal(rows[1]?.image, undefined);
  assert.ok(rows[1]?.documentation.includes("Keeps the size."));
  assert.ok(rows[1]?.documentation.includes('href="https://learn.microsoft.com/stretch#none"'));
  assert.ok(!rows[1]?.documentation.includes("<img"));

  const hover = words.hover.run({
    text,
    offset: noneAt + 1
  });
  assert.equal(hover?.html, rows[1]?.documentation);
  assert.deepEqual(
    words.markers.run({ text }).map(marker => marker.icon.svg),
    [FILL]
  );
});
