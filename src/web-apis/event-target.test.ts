import assert from "node:assert/strict";
import { test } from "node:test";

import { createReleaseScope } from "#src/ide/session.js";

import { HeldEventTarget } from "./event-target.ts";

const TYPE = "change";

class Watched extends HeldEventTarget {
  get onchange() {
    return this.handler(TYPE);
  }

  set onchange(handler: ((event: Event) => void) | null) {
    this.setHandler({
      type: TYPE,
      handler
    });
  }
}

/** A target that notes when it starts and stops being fed. */
function watched() {
  const feed: string[] = [];
  const target = new Watched(() => {
    feed.push("start");
    return () => {
      feed.push("stop");
    };
  });
  return {
    feed,
    target
  };
}

function ignore() {}

test("it is fed from the first listener to the last", () => {
  const { feed, target } = watched();
  target.addEventListener(TYPE, ignore);
  target.addEventListener("other", ignore);
  target.removeEventListener(TYPE, ignore);
  assert.deepEqual(feed, ["start"]);
  target.removeEventListener("other", ignore);
  assert.deepEqual(feed, ["start", "stop"]);
});

test("a listener the platform ends by itself no longer feeds it", () => {
  const controller = new AbortController();
  const ends = {
    once({ target }: { target: Watched }) {
      target.addEventListener(TYPE, ignore, { once: true });
      target.dispatchEvent(new Event(TYPE));
    },
    signal({ target }: { target: Watched }) {
      target.addEventListener(TYPE, ignore, { signal: controller.signal });
      controller.abort();
    },
    capture({ target }: { target: Watched }) {
      target.addEventListener(TYPE, ignore, true);
      target.removeEventListener(TYPE, ignore, true);
    }
  };
  for (const [name, end] of Object.entries(ends)) {
    const made = watched();
    end(made);
    assert.deepEqual(made.feed, ["start", "stop"], name);
  }

  const { feed, target } = watched();
  target.addEventListener(TYPE, ignore, { signal: AbortSignal.abort() });
  assert.notEqual(feed.at(-1), "start");
});

test("a function that listens twice, on the way down and up, feeds it until both are gone", () => {
  const { feed, target } = watched();
  target.addEventListener(TYPE, ignore);
  target.addEventListener(TYPE, ignore, true);
  target.removeEventListener(TYPE, ignore);
  assert.deepEqual(feed, ["start"]);
  target.removeEventListener(TYPE, ignore, true);
  assert.deepEqual(feed, ["start", "stop"]);
});

test("its listeners end with the part of the plugin that added them", () => {
  const { feed, target } = watched();
  const heard: string[] = [];
  const scope = createReleaseScope();
  scope.run(() => {
    target.addEventListener(TYPE, () => heard.push("listener"));
    target.addEventListener(TYPE, () => heard.push("capture"), true);
    target.onchange = () => heard.push("handler");
  });
  target.dispatchEvent(new Event(TYPE));
  scope.release();
  target.dispatchEvent(new Event(TYPE));
  assert.deepEqual(heard.toSorted(), ["capture", "handler", "listener"]);
  assert.deepEqual(feed, ["start", "stop"]);
});

test("a handler is called beside the same function added as a listener, and is replaced alone", () => {
  const { target } = watched();
  let calls = 0;
  function count() {
    calls += 1;
  }

  target.addEventListener(TYPE, count);
  target.onchange = count;
  assert.equal(target.onchange, count);
  target.dispatchEvent(new Event(TYPE));
  assert.equal(calls, 2);
  target.onchange = null;
  assert.equal(target.onchange, null);
  target.dispatchEvent(new Event(TYPE));
  assert.equal(calls, 3);
});
