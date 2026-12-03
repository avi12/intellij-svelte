import assert from "node:assert/strict";
import { test } from "node:test";

import { runPlugin } from "#src/app/run-plugin.js";
import type { Frame } from "#src/messaging/frame.js";
import type { ActionContext, ActionState } from "#src/protocol/areas/ui/actions.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MessageType, PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import { MemoryEnd } from "#src/transport/memory.js";

import {
  actionId,
  actionIdsFeature,
  actionNamesFeature,
  NoActionsError,
  runAction,
  setActionState
} from "./actions.ts";

const PLUGIN_ID = "com.example.todo";
const CONTEXT: ActionContext = {
  path: "/app/src/main.ts",
  selectedPaths: ["/app/src/main.ts", "/app/src/other.ts"],
  selectionStart: 4,
  selectionEnd: 9,
  place: "EditorPopup",
  isSelected: null
};

async function startFakeHost(run: (context: ActionContext) => void = () => {}) {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const states: ActionState[] = [];
  const ran: string[] = [];
  host.onMessage(MessageType.HELLO, () => ({ version: PROTOCOL_VERSION }));
  host.onMessage(MessageType.SET_ACTION_STATE, ({ data }) => {
    states.push(data);
  });
  host.onMessage(MessageType.RUN_ACTION, ({ data }) => {
    if (data.actionId === "Missing") {
      throw new Error("No such action: Missing");
    }

    ran.push(data.actionId);
  });
  const stop = await runPlugin({
    actions: {
      [`${PLUGIN_ID}.greet`]: run
    },
    features: [actionNamesFeature(PLUGIN_ID)],
    transport: pluginEnd,
    onClosed() {}
  });
  return {
    host,
    states,
    ran,
    stop
  };
}

test("run is given where the user was when the action ran", async () => {
  const contexts: ActionContext[] = [];
  const { host, stop } = await startFakeHost(context => contexts.push(context));
  await host.sendMessage(MessageType.ACTION_PERFORMED, {
    actionId: `${PLUGIN_ID}.greet`,
    context: CONTEXT
  });
  await host.sendMessage(MessageType.ACTION_PERFORMED, {
    actionId: `${PLUGIN_ID}.greet`,
    context: {
      path: null,
      selectedPaths: [],
      selectionStart: null,
      selectionEnd: null,
      place: null,
      isSelected: true
    }
  });
  assert.deepEqual(contexts[0], CONTEXT);
  assert.equal(contexts[1]?.path, null);
  assert.equal(contexts[1]?.isSelected, true);
  stop();
});

test("an action with no handler, or with a context in another shape, is refused", async () => {
  const { host, stop } = await startFakeHost();
  await assert.rejects(
    host.sendMessage(MessageType.ACTION_PERFORMED, {
      actionId: `${PLUGIN_ID}.other`,
      context: CONTEXT
    }),
    /no handler is registered/u
  );
  await assert.rejects(
    host.sendMessage(MessageType.ACTION_PERFORMED, {
      actionId: `${PLUGIN_ID}.greet`,
      context: {
        ...CONTEXT,
        selectionStart: -1
      }
    }),
    /malformed/u
  );
  stop();
});

test("actionId returns the id an action names for itself", () => {
  const stopNames = actionNamesFeature(PLUGIN_ID)();
  const stop = actionIdsFeature({ next: "CodeWalkthrough.NextStep" })();
  assert.equal(actionId("next"), "CodeWalkthrough.NextStep");
  assert.equal(actionId("other"), `${PLUGIN_ID}.other`);
  stop();
  stopNames();
});

test("actionId names an action of the running plugin from its entrypoint's name", async () => {
  assert.throws(() => actionId("greet"), NoActionsError);
  const { stop } = await startFakeHost();
  assert.equal(actionId("greet"), `${PLUGIN_ID}.greet`);
  stop();
  assert.throws(() => actionId("greet"), NoActionsError);
});

test("setActionState sends only the parts that change", async () => {
  const { states, stop } = await startFakeHost();
  await setActionState({
    actionId: actionId("greet"),
    isEnabled: false,
    text: "Greeting"
  });
  await setActionState({
    actionId: actionId("greet"),
    isSelected: true,
    isVisible: true
  });
  assert.deepEqual(states, [
    {
      actionId: `${PLUGIN_ID}.greet`,
      isEnabled: false,
      text: "Greeting"
    },
    {
      actionId: `${PLUGIN_ID}.greet`,
      isSelected: true,
      isVisible: true
    }
  ]);
  stop();
});

test("runAction asks the IDE for any action by id and rejects with the host's reason", async () => {
  const { ran, stop } = await startFakeHost();
  await runAction("EditorCopy");
  assert.deepEqual(ran, ["EditorCopy"]);
  await assert.rejects(runAction("Missing"), /No such action: Missing/u);
  stop();
});
