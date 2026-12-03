import assert from "node:assert/strict";
import { test } from "node:test";

import { computeStyle } from "./resolve/cascade.ts";
import { DEFAULT_HOST_FEATURES } from "./resolve/environment.ts";
import type { MediaEnvironment } from "./resolve/environment.ts";
import type { StyleElement } from "./selectors/selector.ts";
import { parseStylesheet } from "./stylesheet/parse.ts";
import { explainDeclaration, propertyOf } from "./values/properties.ts";

const LIGHT: MediaEnvironment = {
  ...DEFAULT_HOST_FEATURES,
  isDark: false,
  width: 800,
  height: 600
};

function styleOf(css: string) {
  const problems: string[] = [];
  const element: StyleElement = {
    name: "panel",
    attributes: new Map([["class", "box"]]),
    parentElement: null
  };
  const result = computeStyle({
    element,
    parent: null,
    sheets: [
      parseStylesheet({
        css,
        file: "m.css"
      })
    ],
    environment: LIGHT,
    onProblem: message => problems.push(message)
  });
  return {
    wire: result.wire,
    problems
  };
}

test("a width, min-width and max-width take a percent, which clears the px key and the other way round", () => {
  assert.deepEqual(propertyOf("width")?.translate("50%").value, {
    width: null,
    widthPercent: 50
  });
  assert.deepEqual(propertyOf("min-width")?.translate("12.5%").value, {
    minWidth: null,
    minWidthPercent: 12.5
  });
  assert.deepEqual(propertyOf("max-width")?.translate("100%").value, {
    maxWidth: null,
    maxWidthPercent: 100
  });
  assert.deepEqual(propertyOf("width")?.translate("40px").value, {
    width: 40,
    widthPercent: null
  });
  assert.deepEqual(propertyOf("width")?.translate("auto").value, {
    width: null,
    widthPercent: null
  });
  assert.deepEqual(propertyOf("height")?.translate("40px").value, { height: 40 });
  assert.match(propertyOf("height")?.translate("50%").error ?? "", /not a length in px/u);
});

test("a later width in px wins over an earlier percent through the cascade", () => {
  const { wire } = styleOf(".box { width: 50% } .box { width: 30px }");
  assert.deepEqual(wire, { width: 30 });
});

test("align-self takes the alignments, flex aliases, and auto gives the parent's align-items back", () => {
  assert.deepEqual(propertyOf("align-self")?.translate("center").value, { alignSelf: "center" });
  assert.deepEqual(propertyOf("align-self")?.translate("flex-end").value, { alignSelf: "end" });
  assert.deepEqual(propertyOf("align-self")?.translate("auto").value, { alignSelf: null });
  assert.match(propertyOf("align-self")?.translate("baseline").error ?? "", /not supported/u);
});

test("transition lists a property, a time, an easing and a delay for each entry, and expands shorthands", () => {
  const transition = propertyOf("transition");
  assert.deepEqual(transition?.translate("height 180ms ease-out").value, {
    transitions: ["height 180 0 0 0.58 1 0"]
  });
  assert.deepEqual(transition?.translate("width 0.2s linear 50ms, background-color 1s").value, {
    transitions: ["width 200 0 0 1 1 50", "backgroundColor 1000 0.25 0.1 0.25 1 0"]
  });
  const margin = transition?.translate("margin 100ms").value?.["transitions"];
  assert.ok(Array.isArray(margin));
  assert.equal(margin.length, 4);
  assert.deepEqual(transition?.translate("all 100ms").value, { transitions: ["all 100 0.25 0.1 0.25 1 0"] });
  assert.deepEqual(transition?.translate("none").value, { transitions: null });
  assert.match(transition?.translate("opacity 1s").error ?? "", /cannot move/u);
  assert.match(transition?.translate("height").error ?? "", /a property and a time/u);
});

test("animation reads its words in any order and the longhands set one key each", () => {
  assert.deepEqual(propertyOf("animation")?.translate("pulse 1.2s ease-in-out 100ms infinite alternate both").value, {
    animationName: "pulse",
    animationDuration: 1200,
    animationDelay: 100,
    animationEasing: ["0.42", "0", "0.58", "1"],
    animationIterations: "infinite",
    animationDirection: "alternate",
    animationFill: "both"
  });
  assert.match(propertyOf("animation")?.translate("a 1s, b 2s").error ?? "", /only one animation/u);
  assert.match(propertyOf("animation")?.translate("1s").error ?? "", /needs a @keyframes name/u);
  assert.partialDeepStrictEqual(propertyOf("animation")?.translate("none").value, { animationName: null });
  assert.deepEqual(propertyOf("animation-duration")?.translate("2s").value, { animationDuration: 2000 });
  assert.deepEqual(propertyOf("animation-iteration-count")?.translate("3").value, { animationIterations: "3" });
  assert.deepEqual(propertyOf("animation-fill-mode")?.translate("forwards").value, { animationFill: "forwards" });
  assert.match(
    explainDeclaration({
      property: "animation-direction",
      value: "sideways"
    }) ?? "",
    /not normal/u
  );
});

test("@keyframes reaches the element that names it, with the steps as style keys", () => {
  const { wire, problems } = styleOf(
    `
    @keyframes grow { from { width: 10px; height: 4px } 50%, 60% { width: 30px } to { width: 20px; background-color: #ff0000 } }
    .box { animation: grow 1s linear infinite }`
  );
  assert.deepEqual(problems, []);
  assert.equal(wire["animationName"], undefined);
  assert.equal(wire["animationDuration"], 1000);
  assert.deepEqual(wire["keyframes"], {
    "0": {
      width: 10,
      height: 4
    },
    "50": {
      width: 30
    },
    "60": {
      width: 30
    },
    "100": {
      width: 20,
      backgroundColor: "#ff0000"
    }
  });
});

test("a keyframe that cannot move, and an animation naming no rule, are reported", () => {
  const first = styleOf("@keyframes k { from { display: none; width: 1px } } .box { animation: k 1s }");
  assert.match(first.problems.join(), /@keyframes k \{ display: none \} cannot move/u);
  assert.deepEqual(first.wire["keyframes"], {
    "0": {
      width: 1
    }
  });
  const second = styleOf(".box { animation: missing 1s }");
  assert.match(second.problems.join(), /names no @keyframes rule/u);
  assert.equal(second.wire["keyframes"], undefined);
  assert.equal(second.wire["animationDuration"], undefined);
});

test("the parser keeps the last @keyframes of a name and names a bad step", () => {
  const sheet = parseStylesheet({
    css: "@keyframes a { from { color: red } } @keyframes a { to { color: blue } oops { color: red } }",
    file: "k.css"
  });
  assert.deepEqual(
    sheet.keyframes.get("a")?.map(frame => frame.offset),
    [100]
  );
  assert.match(sheet.problems.join(), /"oops" in @keyframes a is not from, to or a percentage/u);
});
