import assert from "node:assert/strict";
import { test } from "node:test";

import { decodeImage } from "./decode.ts";
import { sanitizeSvg } from "./sanitize-svg.ts";

const SHAPE = '<path d="M0 0h10v10z" fill="red"/>';

function wrap(inner: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">${inner}</svg>`;
}

test("shapes, gradients and references to the picture's own parts are kept", () => {
  const source = wrap(
    `<defs><linearGradient id="g"><stop offset="0" stop-color="#fff"/></linearGradient></defs><use href="#a"/><rect fill="url(#g)" width="4" height="4"/>${SHAPE}`
  );
  assert.equal(sanitizeSvg(source), source);
});

test("scripts, foreign content and event attributes are removed", () => {
  const cleaned = sanitizeSvg(
    wrap(
      `<script>alert(1)</script><foreignObject><div>x</div></foreignObject><g onclick="x()" onload='y()'>${SHAPE}</g>`
    )
  );
  assert.ok(cleaned);
  assert.doesNotMatch(cleaned, /script|foreignObject|onclick|onload|alert|<div/iu);
  assert.match(cleaned, /<g>/u);
  assert.match(cleaned, /<path /u);
});

test("a link to anything outside the picture is removed, whatever its scheme or its spelling", () => {
  const cleaned = sanitizeSvg(
    wrap(
      `<a href="https://evil.example/x"><use xlink:href="http://evil.example/s.svg#a"/></a><a href=" javascript:alert(1)">t</a><image href="data:image/png;base64,AAAA"/>${SHAPE}`
    )
  );
  assert.ok(cleaned);
  assert.doesNotMatch(cleaned, /evil|javascript|data:|<image/iu);
});

test("a url() that is not a local reference, and a style that imports or fetches, are removed", () => {
  const cleaned = sanitizeSvg(
    wrap(
      `<rect fill="url(https://evil.example/p)" width="1" height="1"/><rect style="fill: url('http://evil.example/p')" width="1" height="1"/><style>@import url(https://evil.example/s.css); .a{fill:red}</style><style>.b{fill:blue}</style>${SHAPE}`
    )
  );
  assert.ok(cleaned);
  assert.doesNotMatch(cleaned, /evil|@import/iu);
  assert.match(cleaned, /\.b\{fill:blue\}/u);
});

test("animation that can rewrite a link, a doctype with entities and processing instructions are removed", () => {
  const cleaned = sanitizeSvg(
    `<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]><!-- note -->${wrap(`<a><set attributeName="href" to="javascript:alert(1)"/></a>${SHAPE}`)}`
  );
  assert.ok(cleaned);
  assert.doesNotMatch(cleaned, /DOCTYPE|ENTITY|<\?xml|note|<set|javascript/iu);
  assert.match(cleaned, /^<svg /u);
});

test("what is not an SVG, or is unclosed in a skipped element, or is too large, is refused", () => {
  assert.equal(sanitizeSvg("<html><body/></html>"), null);
  assert.equal(sanitizeSvg(wrap("<script>never closed")), null);
  assert.equal(sanitizeSvg(wrap("x".repeat(1_000_001))), null);
});

test("an image is told by its bytes: SVG is made safe, PNG, GIF and JPEG go through, WebP and the rest are refused", () => {
  const svg = decodeImage(Buffer.from(wrap(`<script>1</script>${SHAPE}`)));
  assert.ok(svg && "svg" in svg);
  assert.doesNotMatch(svg.svg, /script/u);
  assert.deepEqual(decodeImage(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 1])), {
    data: Buffer.from([0x89, 0x50, 0x4e, 0x47, 1]).toString("base64")
  });
  assert.ok(decodeImage(Buffer.from("GIF89a")));
  assert.ok(decodeImage(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])));
  assert.equal(decodeImage(Buffer.from("RIFF\u0000\u0000\u0000\u0000WEBPVP8 ")), null);
  assert.equal(decodeImage(Buffer.from("plain text")), null);
});
