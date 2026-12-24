import assert from "node:assert/strict";
import { test } from "node:test";

import { cssValueSite } from "#src/css/previews/context.js";

import { cssDeclarations } from "./declarations.ts";
import { findFunction, functionsOf, splitTopLevel } from "./split.ts";
import { tokensOf } from "./tokens.ts";

/** Each declaration as `property: value`. */
function written({ text, path = "a.css" }: { text: string; path?: string }) {
  return cssDeclarations({
    text,
    path
  }).map(({ property, valueStart, valueEnd }) => `${property}: ${text.slice(valueStart, valueEnd)}`);
}

test("arguments split at top-level separators only", () => {
  assert.deepEqual(splitTopLevel({ text: "red, rgb(0, 0, 0) 50%, blue" }), ["red", "rgb(0, 0, 0) 50%", "blue"]);
  assert.deepEqual(splitTopLevel({ text: 'url(a,b), "c,(", d /* , */ e' }), ["url(a,b)", '"c,("', "d e"]);
  assert.deepEqual(
    splitTopLevel({
      text: "calc(1px + 2px)  /* gap */ red",
      separator: " "
    }),
    ["calc(1px + 2px)", "red"]
  );
  assert.deepEqual(
    functionsOf("url(a) linear-gradient(red, rgb(1 2 3))").map(call => call.name),
    ["url", "linear-gradient"]
  );
  assert.deepEqual(
    functionsOf("--mine(1) blur(2px").map(({ name, args }) => [name, args]),
    [
      ["--mine", "1"],
      ["blur", "2px"]
    ]
  );
  assert.equal(
    findFunction({
      value: "a(b(1)) b(2)",
      isWanted: name => name === "b"
    })?.args,
    "1"
  );
});

test("every character of a text is in one token, unfinished text too", () => {
  for (const text of [
    "a{b:c",
    "'open",
    "/* open",
    "url(a b",
    "\\",
    "#{$x}: @{y} // z\n1.5e3px-1",
    "é\\26 B(",
    '"a\\'
  ]) {
    const tokens = [
      ...tokensOf({
        text,
        hasLineComments: true
      })
    ];
    assert.equal(tokens.map(token => token.text).join(""), text);
  }
});

test("a declaration is found past comments and strings, with any name, and whole", () => {
  for (const [text, expected] of [
    ["a{ /* note: x */ border-radius:1px}", ["border-radius: 1px"]],
    ["a{\n  /* a comment */\n  color: red;\n}", ["color: red"]],
    ["a{--space-2:var(--space-1)}", ["--space-2: var(--space-1)"]],
    ["a{--Größe: 1px; COLOR: red}", ["--Größe: 1px", "color: red"]],
    ['a{background:url("a;.png") red; top:0}', ['background: url("a;.png") red', "top: 0"]],
    ["a{background:url(data:image/png;base64,x=)}", ["background: url(data:image/png;base64,x=)"]],
    ["a{top:if(media(print): 1px; else: 2px)}", ["top: if(media(print): 1px; else: 2px)"]],
    ["a:hover{&:focus{color:red}b c{top:0}}", ["color: red", "top: 0"]],
    ["@media (width > 1px){a{color:red}}", ["color: red"]],
    ["a{--set:{a:b;c:d};top:0}", ["--set: {a:b;c:d}", "top: 0"]],
    ["a{color:rgb(1 2 3;top:0}b{left:0}", ["color: rgb(1 2 3;top:0", "left: 0"]]
  ] as const) {
    assert.deepEqual(written({ text }), expected, text);
  }
});

test("SCSS, Sass and markup are read as what they are", () => {
  for (const [path, text, expected] of [
    ["a.scss", "a{ // don't: x\n  width: #{$w}; .b-#{$i} { top: 0 } }", ["width: #{$w}", "top: 0"]],
    ["a.sass", "a\n  color: red\n  top: 0\n", ["color: red", "top: 0"]],
    ["a.svelte", '<p style="color: {a ? "x" : "y"}; top: 0">top: 1</p>', ['color: {a ? "x" : "y"}', "top: 0"]],
    ["a.svelte", '<style lang="scss">a{ // b: c\n top: 0 }</style> left: 0', ["top: 0"]],
    ["a.html", '<p style="font-family: &quot;Inter&quot;; top: 0">', ["font-family: &quot;Inter&quot;", "top: 0"]]
  ] as const) {
    assert.deepEqual(
      written({
        text,
        path
      }),
      expected,
      text
    );
  }
});

test("the caret is in a value until the declaration, the string or the comment says otherwise", () => {
  for (const [marked, property] of [
    ["a { color: re|", "color"],
    ['a { background: url("a.png") re|d; }', "background"],
    ["a { /* x: y */ --é-1: re|", "--é-1"],
    ["a { color: if(print: 1; else: re|", "color"],
    ['a { font: "Seg|', undefined],
    ["a { color: /* re|", undefined],
    ["a { color: red; |", undefined],
    ["a { color: red } b|", undefined]
  ] as const) {
    const text = marked.replace("|", "");
    const site = cssValueSite({
      text,
      path: "a.css",
      offset: marked.indexOf("|")
    });
    assert.equal(site?.property, property, marked);
  }
  const inExpression = '<p style="color: {x ? "a" : 1}; top: ';
  assert.equal(
    cssValueSite({
      text: inExpression,
      path: "a.svelte",
      offset: inExpression.length
    })?.property,
    "top"
  );
});

test("a large stylesheet is read once, not once for each declaration", () => {
  const text = "a { color: var(--a); background: linear-gradient(red, blue) }\n".repeat(20_000);
  const started = performance.now();
  assert.equal(
    cssDeclarations({
      text,
      path: "a.css"
    }).length,
    40_000
  );
  // About 0.4 s; the scan this replaced looked at all the text before each declaration again
  assert.ok(performance.now() - started < 5000);
});
