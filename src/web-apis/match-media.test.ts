import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { applyTheme, matchMedia } from "./match-media.ts";
import type { MediaQueryListEvent } from "./match-media.ts";

const DARK_QUERY = "(prefers-color-scheme: dark)";
const LIGHT_QUERY = "( prefers-color-scheme:light )";

function setDark(isDark: boolean) {
  applyTheme({
    isDark,
    name: isDark ? "Darcula" : "Light"
  });
}

afterEach(() => {
  setDark(false);
});

test("a color scheme query follows the theme of the IDE", () => {
  const dark = matchMedia(DARK_QUERY);
  const light = matchMedia(LIGHT_QUERY);
  assert.equal(dark.matches, false);
  assert.equal(light.matches, true);
  setDark(true);
  assert.equal(dark.matches, true);
  assert.equal(light.matches, false);
  assert.equal(matchMedia(DARK_QUERY).matches, true);
});

test("a query the IDE cannot answer never matches", () => {
  const width = matchMedia("(min-width: 600px)");
  assert.equal(width.media, "(min-width: 600px)");
  assert.equal(width.matches, false);
  setDark(true);
  assert.equal(width.matches, false);
});

test("a change of theme is told once to onchange and to listeners, and a repeat is not", () => {
  const list = matchMedia(DARK_QUERY);
  const heard: MediaQueryListEvent[] = [];
  let listenerCalls = 0;
  list.onchange = event => {
    heard.push(event);
  };
  list.addEventListener("change", () => {
    listenerCalls += 1;
  });
  setDark(true);
  setDark(true);
  assert.equal(heard.length, 1);
  assert.equal(listenerCalls, 1);
  assert.equal(heard[0]?.matches, true);
  assert.equal(heard[0]?.media, DARK_QUERY);
  setDark(false);
  assert.equal(heard.length, 2);
  assert.equal(heard[1]?.matches, false);
});
