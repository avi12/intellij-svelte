import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";

import { applyTheme, matchMedia } from "./match-media.ts";
import type { MediaQueryList, MediaQueryListEvent } from "./match-media.ts";

const DARK_QUERY = "(prefers-color-scheme: dark)";
const LIGHT_QUERY = "( prefers-color-scheme:light )";

setFlagsFromString("--expose-gc");
const collectNow: () => void = runInNewContext("gc");

/** Collects garbage once what this turn of the event loop still holds is let go of. */
async function collect() {
  await setImmediate();
  collectNow();
  await setImmediate();
}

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

test("a list nothing but its listener keeps goes on telling changes after a garbage collection", async () => {
  const controller = new AbortController();
  const heard: string[] = [];
  matchMedia(DARK_QUERY).addEventListener("change", () => heard.push("listener"), { signal: controller.signal });
  matchMedia(DARK_QUERY).onchange = () => heard.push("onchange");
  setDark(true);
  await collect();
  setDark(false);
  controller.abort();
  setDark(true);
  assert.deepEqual(heard, ["listener", "onchange", "listener", "onchange", "onchange"]);
});

test("a list nothing listens to any more is collected", async () => {
  function forgotten(use: (list: MediaQueryList) => void) {
    const list = matchMedia(DARK_QUERY);
    use(list);
    return new WeakRef(list);
  }

  function ignore() {}

  const controller = new AbortController();
  const lists = {
    neverHeard: forgotten(() => {}),
    removed: forgotten(list => {
      list.addEventListener("change", ignore);
      list.removeEventListener("change", ignore);
    }),
    cleared: forgotten(list => {
      list.onchange = ignore;
      list.onchange = null;
    }),
    aborted: forgotten(list => list.addEventListener("change", ignore, { signal: controller.signal })),
    toldOnce: forgotten(list => list.addEventListener("change", ignore, { once: true }))
  };
  controller.abort();
  setDark(true);
  await collect();
  const kept = Object.entries(lists).filter(([, list]) => list.deref() !== undefined);
  assert.deepEqual(
    kept.map(([name]) => name),
    []
  );
});

test("a list that starts to be listened to tells only what changes from then on", () => {
  const list = matchMedia(DARK_QUERY);
  setDark(true);
  let calls = 0;
  list.addEventListener("change", () => {
    calls += 1;
  });
  applyTheme({
    isDark: true,
    name: "Another dark one"
  });
  assert.equal(calls, 0);
  setDark(false);
  assert.equal(calls, 1);
});
