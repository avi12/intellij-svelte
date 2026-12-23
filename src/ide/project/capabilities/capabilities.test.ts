import assert from "node:assert/strict";
import { test } from "node:test";

import { CapabilitiesMessageType } from "#src/protocol/areas/project/capabilities.js";
import { Capability } from "#src/protocol/names/capability.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { hasCapability, onCapabilityChanged } from "./capabilities.ts";
import type * as CapabilitiesModule from "./capabilities.ts";

const { READ_CAPABILITY, CAPABILITY_CHANGED } = CapabilitiesMessageType;

function indexState({ isAvailable, revision }: { isAvailable: boolean; revision: number }) {
  return {
    capability: Capability.INDEX,
    isAvailable,
    revision
  };
}

/** A fake IDE, a listener on the index, and what it heard. */
async function ideHeard() {
  const ide = await createFakeIde();
  const heard: boolean[] = [];
  const stop = onCapabilityChanged("index", isAvailable => {
    heard.push(isAvailable);
  });
  return {
    ide,
    heard,
    stop
  };
}

test("hasCapability asks the host about the one it names", async () => {
  const ide = await createFakeIde();
  ide.answer(READ_CAPABILITY, ({ data: { capability } }) => ({
    capability,
    isAvailable: capability === Capability.BROWSER,
    revision: 0
  }));
  assert.equal(await hasCapability("browser"), true);
  assert.equal(await hasCapability("index"), false);
  assert.equal(await hasCapability(Capability.TERMINAL), false);
  await ide.stop();
});

test("a listener hears each change of its own capability until it stops", async () => {
  const { ide, heard, stop } = await ideHeard();
  await ide.host.sendMessage(
    CAPABILITY_CHANGED,
    indexState({
      isAvailable: true,
      revision: 1
    })
  );
  await ide.host.sendMessage(CAPABILITY_CHANGED, {
    capability: Capability.TERMINAL,
    isAvailable: false,
    revision: 1
  });
  assert.deepEqual(heard, [true]);
  stop();
  const again = onCapabilityChanged("index", isAvailable => {
    heard.push(isAvailable);
  });
  await ide.host.sendMessage(
    CAPABILITY_CHANGED,
    indexState({
      isAvailable: false,
      revision: 2
    })
  );
  assert.deepEqual(heard, [true, false]);
  again();
  await ide.stop();
});

test("an answer and a report that pass each other leave the newer state", async () => {
  const { ide, heard, stop } = await ideHeard();
  // The host read its state, then the index came, and the report overtook the answer
  ide.answer(READ_CAPABILITY, async () => {
    await ide.host.sendMessage(
      CAPABILITY_CHANGED,
      indexState({
        isAvailable: true,
        revision: 2
      })
    );
    return indexState({
      isAvailable: false,
      revision: 1
    });
  });
  assert.equal(await hasCapability("index"), true);
  await ide.host.sendMessage(
    CAPABILITY_CHANGED,
    indexState({
      isAvailable: false,
      revision: 1
    })
  );
  assert.deepEqual(heard, [true]);
  stop();
  await ide.stop();
});

test("a report is taken when nothing listens, and is known to the next question", async () => {
  const ide = await createFakeIde();
  await ide.host.sendMessage(
    CAPABILITY_CHANGED,
    indexState({
      isAvailable: true,
      revision: 2
    })
  );
  ide.answer(READ_CAPABILITY, () =>
    indexState({
      isAvailable: false,
      revision: 1
    })
  );
  assert.equal(await hasCapability("index"), true);
  await ide.stop();
});

test("a second copy of the framework, as a development run loads one, hears the reports too", async () => {
  const ide = await createFakeIde();
  const copy: typeof CapabilitiesModule = await import(`./capabilities.ts?copy=${Date.now()}`);
  const heard: string[] = [];
  onCapabilityChanged("index", () => {
    heard.push("first");
  });
  copy.onCapabilityChanged("index", () => {
    heard.push("second");
  });
  await ide.host.sendMessage(
    CAPABILITY_CHANGED,
    indexState({
      isAvailable: true,
      revision: 1
    })
  );
  assert.deepEqual(heard, ["first", "second"]);
  await ide.stop();
});
