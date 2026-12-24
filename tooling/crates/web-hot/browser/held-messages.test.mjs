import assert from "node:assert/strict";
import { test } from "node:test";

test("a message that comes before the entry has run reaches the page after it", async () => {
  const target = new EventTarget();
  globalThis.window = target;
  globalThis.MessageEvent = class extends Event {
    constructor(type, { data }) {
      super(type);
      this.data = data;
    }
  };
  const { releaseMessages } = await import("./held-messages.js");
  const heard = [];
  const early = new Event("message");
  early.data = "early";
  early.ports = [];
  target.dispatchEvent(early);
  target.addEventListener("message", ({ data }) => heard.push(data));
  assert.deepEqual(heard, []);
  releaseMessages();
  releaseMessages();
  assert.deepEqual(heard, ["early"]);
  const late = new Event("message");
  late.data = "late";
  target.dispatchEvent(late);
  assert.deepEqual(heard, ["early", "late"]);
});
