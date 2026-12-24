import assert from "node:assert/strict";
import test from "node:test";

import { symbolAt, SymbolKind } from "./locate.ts";

/** What `symbolAt` gives where the `^` before `needle` marks: the kind, the name and the parent, and the text it covers. */
function placeOf({ marked, path }: { marked: string; path: string }) {
  const offset = marked.indexOf("^");
  const text = marked.replace("^", "");
  const symbol = symbolAt({
    text,
    path,
    offset
  });
  if (symbol === null) {
    return null;
  }

  const covered = text.slice(symbol.start, symbol.end);
  return [symbol.kind, symbol.name, symbol.parent, covered].filter(part => part !== undefined);
}

function placeIn(stylesheet: string) {
  return placeOf({
    marked: stylesheet,
    path: "a.css"
  });
}

test("an at-rule, a pseudo-class and a pseudo-element are symbols, named as the standards spell them", () => {
  assert.deepEqual(placeIn("@star^ting-style{a{opacity:0}}"), [
    SymbolKind.CSS_AT_RULE,
    "@starting-style",
    "@starting-style"
  ]);
  assert.deepEqual(placeIn("@cont^ainer style(--a: 1) {}"), [SymbolKind.CSS_AT_RULE, "@container", "@container"]);
  assert.deepEqual(placeIn("a:^hover, b {}"), [SymbolKind.CSS_PSEUDO, ":hover", ":hover"]);
  assert.deepEqual(placeIn("a^:hover {}"), [SymbolKind.CSS_PSEUDO, ":hover", ":hover"]);
  assert.deepEqual(placeIn("a { &:nth-^child(2n+1) { color: red } }"), [
    SymbolKind.CSS_PSEUDO,
    ":nth-child()",
    ":nth-child"
  ]);
  assert.deepEqual(placeIn("::view-transition-^group(card) {}"), [
    SymbolKind.CSS_PSEUDO,
    "::view-transition-group()",
    "::view-transition-group"
  ]);
  assert.deepEqual(placeIn("ul::scroll-^button(right) {}"), [
    SymbolKind.CSS_PSEUDO,
    "::scroll-button()",
    "::scroll-button"
  ]);
  assert.deepEqual(placeIn("a:not(b:^focus) {}"), [SymbolKind.CSS_PSEUDO, ":focus", ":focus"]);
  assert.deepEqual(placeIn("@page :fi^rst {}"), [SymbolKind.CSS_PSEUDO, ":first", ":first"]);
  assert.equal(placeIn("a^ > b:hover {}"), null);
  assert.equal(placeIn(".b^ox:hover {}"), null);
});

test("a function and a unit are symbols of their own, in the property they are a value of", () => {
  assert.deepEqual(placeIn("a { color: okl^ch(70% 0.1 200) }"), [SymbolKind.CSS_FUNCTION, "oklch()", "color", "oklch"]);
  assert.deepEqual(placeIn("a { width: calc(1c^qi + 2px) }"), [SymbolKind.CSS_UNIT, "cqi", "width", "1cqi"]);
  assert.deepEqual(placeIn("a { margin: ^-0.5em }"), [SymbolKind.CSS_UNIT, "em", "margin", "-0.5em"]);
  assert.deepEqual(placeIn("a { background: u^rl(x.png) }"), [SymbolKind.CSS_FUNCTION, "url()", "background", "url"]);
  assert.deepEqual(placeIn("a { color: --sha^de(red) }"), [SymbolKind.CSS_FUNCTION, "--shade()", "color", "--shade"]);
  assert.deepEqual(placeIn("@media (min-width: 40^rem) {}"), [SymbolKind.CSS_UNIT, "rem", "40rem"]);
  assert.deepEqual(placeIn("a { opacity: ^1 }"), [SymbolKind.CSS_VALUE, "1", "opacity", "1"]);
});

test("a branch of if() is a value of the property around it, and what it asks is a declaration of its own", () => {
  const branches = "a{color:if(style(--a:1): red; else: ^blue)}";
  assert.deepEqual(placeIn(branches), [SymbolKind.CSS_VALUE, "blue", "color", "blue"]);
  assert.deepEqual(placeIn("a{color:if(style(--a:1): ^red; else: blue)}"), [
    SymbolKind.CSS_VALUE,
    "red",
    "color",
    "red"
  ]);
  assert.deepEqual(placeIn("a{color:if(style(--^a:1): red; else: blue)}"), [
    SymbolKind.CSS_CUSTOM_PROPERTY,
    "--a",
    "--a"
  ]);
  assert.deepEqual(placeIn("a{color:if(supports(display: gr^id): red)}"), [
    SymbolKind.CSS_VALUE,
    "grid",
    "display",
    "grid"
  ]);
  assert.deepEqual(placeIn("a{width:if(media(width > 1^00px): 50%)}"), [SymbolKind.CSS_UNIT, "px", "100px"]);
  assert.equal(placeIn("a{color:if(media(pri^nt): red; else: blue)}"), null);
  assert.equal(placeIn("a{color:if(style(--a:1): red; el^se: blue)}"), null);
});

test("a declaration in supports() or style() is one, wherever it stands", () => {
  const grid = [SymbolKind.CSS_VALUE, "grid", "display", "grid"];
  assert.deepEqual(placeIn("@import url(x.css) layer(a) supports(display: gr^id);"), grid);
  assert.deepEqual(placeIn("@supports (color: red) and (not (display: gr^id)) {}"), grid);
  assert.deepEqual(placeIn("@supports (dis^play: grid) {}"), [SymbolKind.CSS_PROPERTY, "display", "display"]);
  assert.deepEqual(placeIn("@supports selector(a:^has(b)) {}"), [SymbolKind.CSS_PSEUDO, ":has()", ":has"]);
  assert.deepEqual(placeIn("@container card style(--th^eme: dark) {}"), [
    SymbolKind.CSS_CUSTOM_PROPERTY,
    "--theme",
    "--theme"
  ]);
  assert.deepEqual(placeIn("@container style(--theme: da^rk) {}"), [SymbolKind.CSS_VALUE, "dark", "--theme", "dark"]);
  assert.equal(placeIn("@media (min-^width: 40rem) {}"), null);
  assert.equal(placeIn("@supports (color: red) a^nd (display: grid) {}"), null);
});

test("a name of any script is whole, and a string or a comment ends nothing", () => {
  assert.deepEqual(placeIn("a{--^é:1}"), [SymbolKind.CSS_CUSTOM_PROPERTY, "--é", "--é"]);
  assert.deepEqual(placeIn("a{color:var(--é^t)}"), [SymbolKind.CSS_CUSTOM_PROPERTY, "--ét", "color", "--ét"]);
  assert.deepEqual(placeIn('a{content:"; color: {" cou^nter(x)}'), [
    SymbolKind.CSS_FUNCTION,
    "counter()",
    "content",
    "counter"
  ]);
  assert.deepEqual(placeIn("a{/* color: */ dis^play: grid}"), [SymbolKind.CSS_PROPERTY, "display", "display"]);
  assert.equal(placeIn("a{/* co^lor: red */ display: grid}"), null);
  assert.deepEqual(placeIn('a{font-family:"Seg^oe UI"}'), [SymbolKind.CSS_VALUE, "Segoe", "font-family", "Segoe"]);
});

test("a style block of a component is read as a stylesheet is", () => {
  assert.deepEqual(
    placeOf({
      marked: "<p>a</p><style>p:ho^ver { color: red }</style>",
      path: "A.svelte"
    }),
    [SymbolKind.CSS_PSEUDO, ":hover", ":hover"]
  );
  assert.deepEqual(
    placeOf({
      marked: "<style>p { color: r^ed }</style>",
      path: "A.svelte"
    }),
    [SymbolKind.CSS_VALUE, "red", "color", "red"]
  );
});
