import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { SESSION_SCHEMAS, SessionMessageType } from "#src/protocol/areas/platform/session.js";
import type { HostEnvironment } from "#src/protocol/areas/platform/session.js";
import { applyEnvironment, matchMedia } from "#src/web-apis/page/match-media.js";

const DESKTOP: HostEnvironment = {
  reducedMotion: "no-preference",
  contrast: "no-preference",
  reducedTransparency: "no-preference",
  forcedColors: "none",
  scale: 1,
  hover: "hover",
  anyHover: "hover",
  pointer: "fine",
  anyPointer: "fine",
  update: "fast",
  scripting: "enabled",
  displayMode: "standalone",
  colorBits: 8,
  locale: "en"
};

function ask(query: string) {
  return matchMedia(query).matches;
}

afterEach(() => {
  applyEnvironment(DESKTOP);
});

test("the environment message is checked: a known value, or null for what the platform cannot answer", () => {
  const { data } = SESSION_SCHEMAS[SessionMessageType.ENVIRONMENT_CHANGED];
  assert.equal(data.safeParse(DESKTOP).success, true);
  assert.equal(
    data.safeParse({
      ...DESKTOP,
      reducedMotion: null,
      contrast: null,
      colorBits: null,
      locale: "en"
    }).success,
    true
  );
  assert.equal(
    data.safeParse({
      ...DESKTOP,
      systemColors: {
        canvas: "#f7f8fa"
      }
    }).success,
    true
  );
  assert.equal(
    data.safeParse({
      ...DESKTOP,
      systemColors: {
        canvas: "white"
      }
    }).success,
    false
  );
  assert.equal(
    data.safeParse({
      ...DESKTOP,
      contrast: "high"
    }).success,
    false
  );
  assert.equal(
    data.safeParse({
      ...DESKTOP,
      scale: 0
    }).success,
    false
  );
  assert.equal(
    data.safeParse({
      ...DESKTOP,
      hover: undefined
    }).success,
    false
  );
});

test("what the host reports answers every media feature", () => {
  applyEnvironment({
    ...DESKTOP,
    reducedMotion: "reduce",
    contrast: "more",
    reducedTransparency: "reduce",
    forcedColors: "active",
    scale: 2,
    hover: "none",
    anyHover: "none",
    pointer: "coarse",
    anyPointer: "coarse",
    update: "slow",
    scripting: "none",
    displayMode: "fullscreen",
    colorBits: 10,
    locale: "en"
  });
  assert.equal(ask("(prefers-reduced-motion: reduce)"), true);
  assert.equal(ask("(prefers-contrast: more) and (forced-colors: active)"), true);
  assert.equal(ask("(prefers-reduced-transparency: reduce)"), true);
  assert.equal(ask("(resolution: 2dppx) and (-webkit-device-pixel-ratio: 2) and (min-resolution: 192dpi)"), true);
  assert.equal(ask("(hover: none) and (any-hover: none) and (pointer: coarse) and (any-pointer: coarse)"), true);
  assert.equal(ask("(update: slow) and (scripting: none) and (display-mode: fullscreen)"), true);
  assert.equal(ask("(color: 10) and (min-color: 8)"), true);
  assert.equal(ask("(hover: hover)"), false);
});

test("a feature the platform cannot answer matches nothing, and the first query says so by name, once", context => {
  const warnings: string[] = [];
  context.mock.method(console, "warn", (message: string) => warnings.push(message));
  applyEnvironment({
    ...DESKTOP,
    reducedMotion: null,
    contrast: null
  });
  assert.equal(ask("(prefers-reduced-motion: reduce)"), false);
  assert.equal(ask("(prefers-reduced-motion: no-preference)"), false);
  assert.equal(ask("(prefers-contrast)"), false);
  assert.equal(ask("(prefers-reduced-transparency: no-preference)"), true);
  assert.equal(warnings.length, 2);
  assert.match(warnings[0] ?? "", /"prefers-reduced-motion"/u);
  assert.match(warnings[1] ?? "", /"prefers-contrast"/u);
});

test("matchMedia follows a change of the environment, and a repeat tells nobody", () => {
  const contrast = matchMedia("(prefers-contrast: more)");
  const events: boolean[] = [];
  contrast.addEventListener("change", event => events.push("matches" in event && event.matches === true));
  assert.equal(contrast.matches, false);
  applyEnvironment({
    ...DESKTOP,
    contrast: "more"
  });
  assert.equal(contrast.matches, true);
  applyEnvironment({
    ...DESKTOP,
    contrast: "more"
  });
  assert.deepEqual(events, [true]);
});

test("a copy of the module imported again knows the theme the host reported to the copy before it", async () => {
  const first = await import("#src/css/environment.js");
  first.setDarkScheme(true);
  try {
    // A dev run imports the framework again after it changes, and the host does not tell the theme again
    const fresh: unknown = await import(`${import.meta.resolve("#src/css/environment.js")}?copy=1`);
    const isModule = typeof fresh === "object" && fresh !== null && "isDarkScheme" in fresh;
    assert.ok(isModule && typeof fresh.isDarkScheme === "function");
    assert.equal(fresh.isDarkScheme(), true);
  } finally {
    first.setDarkScheme(false);
  }
});
