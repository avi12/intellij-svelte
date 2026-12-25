import assert from "node:assert/strict";
import { test } from "node:test";

import { compileSvelte } from "#src/vite/compile.js";

import { withFilledBlocks } from "./style-blocks.ts";

function styled(css: string) {
  return `<p class="a">x</p>\n<style lang="css">${css}</style>`;
}

function compiled(css: string) {
  return compileSvelte({
    filename: "Card.svelte",
    source: styled(css)
  });
}

test("a custom property of a component holds a block, which the style engine gets", () => {
  for (const css of [
    ".a { --x: { a: b }; color: red }",
    ".a{--x:{}}",
    '.a { --x: { content: "😀" }; color: red }',
    '.a { --x: { a: "}"; b: { c: d } } }',
    ".a { color: red; --x : one { a: b } two; & .b { --y: ({ c: d }) } }"
  ]) {
    assert.ok(compiled(css).includes(JSON.stringify(css)), css);
  }
  // The engine leaves comments out
  assert.ok(compiled(".a { --x: { /* } */ b: c } }").includes('".a { --x: {  b: c } }"'));
});

test("a rule in a component's @scope starts with a combinator", () => {
  const css = "@scope (.a) { > p { color: red } }";
  assert.ok(compiled(css).includes(JSON.stringify(css)));
});

test("only the blocks of custom properties are filled, and nothing moves", () => {
  const source = styled(".a {\n  --x: {\n    a: b\n  };\n  .b { color: red }\n}");
  const filled = withFilledBlocks(source);
  assert.equal(filled, styled(".a {\n  --x: x\nxxxxxxxx\nxxx;\n  .b { color: red }\n}"));

  for (const css of [
    ".a { --x: 1px; color: red }",
    '.a { content: "--x: { a }"; /* --x: { a } */ color: red }',
    ".a { background: url(--x:{a}) } .b--x:hover { color: red }",
    "@media (width > 1px) { .a { color: var(--x) } }"
  ]) {
    assert.equal(withFilledBlocks(styled(css)), styled(css));
  }
});

test("a style tag that a comment or a script only names is no style", () => {
  const css = '.a { --x: { a: b }; content: "c" }';
  for (const before of ["<!-- <style> isn't -->", "<script>const tag = '<style>;--x: { a }'; // isn't\n</script>"]) {
    const source = `${before}\n${styled(css)}`;
    assert.equal(withFilledBlocks(source), `${before}\n${styled(css.replace("{ a: b }", "xxxxxxxx"))}`);
  }
});

test("CSS that is wrong is still refused, at its place", () => {
  assert.throws(() => compiled(".a { --x: { a: b }"), /Unexpected end of input/u);
  assert.throws(() => compiled(".a { --x: { a: b } } }"), /Expected a valid CSS identifier/u);
  assert.throws(
    () => compiled(".a { --x: { a: b }; } .3b { }"),
    error => error instanceof Error && "start" in error && JSON.stringify(error.start).includes('"line":2')
  );
});
