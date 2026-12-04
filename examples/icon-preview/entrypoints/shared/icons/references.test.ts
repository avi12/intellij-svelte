import assert from "node:assert/strict";
import { test } from "node:test";

import { suggestIconNames } from "./icon-names.ts";
import { findReferences, inlayOffset, referenceAt, ReferenceKind } from "./references.ts";

test("an AllIcons name is found quoted or bare, in any language, with its range", () => {
  const text = 'val a = "AllIcons.Actions.Copy"\nAllIcons.General.Add';
  const found = findReferences(text);
  assert.deepEqual(
    found.map(({ kind, value }) => [kind, value]),
    [
      [ReferenceKind.ICON, "AllIcons.Actions.Copy"],
      [ReferenceKind.ICON, "AllIcons.General.Add"]
    ]
  );
  const [first] = found;
  assert.ok(first);
  assert.equal(text.slice(first.start, first.end), "AllIcons.Actions.Copy");
});

test("a string that ends in an image extension is an image, a plain string or an unsafe scheme is not", () => {
  const text = [
    'a: "assets/logo.svg"',
    "b: 'https://example.com/pic.PNG?size=2'",
    "c: `file:///C:/x/y.gif`",
    'd: "notes.txt"',
    'e: "javascript:alert(1).svg"',
    'f: "https://example.com/page"',
    'g: "my picture.png"',
    "h: `${base}/x.png`"
  ].join("\n");
  assert.deepEqual(
    findReferences(text).map(({ value }) => value),
    ["assets/logo.svg", "https://example.com/pic.PNG?size=2", "file:///C:/x/y.gif"]
  );
});

test("the inlay goes after the closing quote of a quoted name and right after a bare one", () => {
  const [quoted] = findReferences('x = "AllIcons.Actions.Copy";');
  const [bare] = findReferences("x = AllIcons.Actions.Copy;");
  assert.ok(quoted && bare);
  assert.equal(
    inlayOffset({
      text: 'x = "AllIcons.Actions.Copy";',
      reference: quoted
    }),
    27
  );
  assert.equal(
    inlayOffset({
      text: "x = AllIcons.Actions.Copy;",
      reference: bare
    }),
    25
  );
});

test("the reference at an offset is the one whose range holds it", () => {
  const references = findReferences('"AllIcons.Actions.Copy" "a.svg"');
  assert.equal(
    referenceAt({
      references,
      offset: 5
    })?.value,
    "AllIcons.Actions.Copy"
  );
  assert.equal(
    referenceAt({
      references,
      offset: 25
    })?.value,
    "a.svg"
  );
  assert.equal(
    referenceAt({
      references,
      offset: 23
    }),
    undefined
  );
});

test("icon names are offered after at least three letters of AllIcons, from the start of the word", () => {
  const names = ["AllIcons.Actions.Copy", "AllIcons.General.Add"];
  assert.deepEqual(
    suggestIconNames({
      text: 'x = "AllIcons.Ac',
      offset: 16,
      names,
      limit: 10
    }),
    {
      start: 5,
      names: ["AllIcons.Actions.Copy"]
    }
  );
  assert.equal(
    suggestIconNames({
      text: "Al",
      offset: 2,
      names,
      limit: 10
    }),
    null
  );
  assert.equal(
    suggestIconNames({
      text: "Other.Ac",
      offset: 8,
      names,
      limit: 10
    }),
    null
  );
});
