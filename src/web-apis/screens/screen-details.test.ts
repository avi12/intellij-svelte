import assert from "node:assert/strict";
import { test } from "node:test";

import { createFakeIde } from "#src/testing/fake-ide.js";

import { getScreenDetails } from "./screen-details.ts";

const SCREEN = {
  label: "one",
  left: 0,
  top: 0,
  width: 800,
  height: 600,
  availLeft: 0,
  availTop: 0,
  availWidth: 800,
  availHeight: 560,
  colorDepth: 24,
  devicePixelRatio: 1,
  isPrimary: true
};

// Nothing is held between calls, so a replaced module simply asks again
test("each call reads the screens anew", async () => {
  const ide = await createFakeIde();
  ide.setScreens({
    screens: [SCREEN],
    currentIndex: 0
  });
  const first = await getScreenDetails();
  assert.equal(first.currentScreen?.label, "one");
  ide.setScreens({
    screens: [],
    currentIndex: 0
  });
  const second = await getScreenDetails();
  assert.equal(second.screens.length, 0);
  await ide.stop();
});
