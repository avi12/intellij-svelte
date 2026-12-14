import assert from "node:assert/strict";
import { test } from "node:test";

import { symbolDocHtml } from "./symbol-docs.ts";

const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"/>';

test("with a picture, a markdown image the description starts with is left out: one picture only", () => {
  const html = symbolDocHtml({
    doc: {
      kind: "css-property",
      name: "--accent",
      picture: PICTURE,
      description: "![swatch](data:image/svg+xml,x) The accent."
    }
  });
  assert.equal(html.match(/<img/gu)?.length, 1);
  assert.ok(html.includes("<p>The accent.</p>"));
});

test("without a picture, the description is kept whole", () => {
  const html = symbolDocHtml({
    doc: {
      kind: "css-property",
      name: "--accent",
      description: "![swatch](x) The accent."
    }
  });
  assert.ok(html.includes("![swatch](x) The accent."));
});

test("with a picture, a bold title line right after the left-out image is left out too", () => {
  const html = symbolDocHtml({
    doc: {
      kind: "css-property",
      name: "-winui-shadow",
      picture: PICTURE,
      description: "![shadow](data:image/svg+xml,x)\n**-winui-shadow: composition**\nA composition shadow."
    }
  });
  assert.equal(html.match(/<img/gu)?.length, 1);
  assert.ok(!html.includes("**"));
  assert.ok(html.includes("<p>A composition shadow.</p>"));
});

test("with a picture, bold text that opens a sentence after the image is kept", () => {
  const html = symbolDocHtml({
    doc: {
      kind: "css-property",
      name: "--accent",
      picture: PICTURE,
      description: "![swatch](x) **Bold** start of the sentence."
    }
  });
  assert.ok(html.includes("<p>**Bold** start of the sentence.</p>"));
});
