import assert from "node:assert/strict";
import { test } from "node:test";

import { runPlugin } from "#src/app/run-plugin.js";
import type { Frame } from "#src/messaging/frame.js";
import { ThemeColorKey } from "#src/protocol/areas/editor/workspace.js";
import type { ThemeColors } from "#src/protocol/areas/editor/workspace.js";
import { WorkspaceMessageType } from "#src/protocol/areas/editor/workspace.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { createIdeLink } from "#src/protocol/link.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import { MESSAGE_SCHEMAS } from "#src/protocol/schemas/schemas.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { readThemeColors, resolveReferences, sendKeys } from "./workspace.ts";

const colorsSchema = MESSAGE_SCHEMAS[WorkspaceMessageType.READ_THEME_COLORS].returns;
const COLORS = colorsSchema.parse(Object.fromEntries(Object.values(ThemeColorKey).map(key => [key, "#2b2d30"])));

async function startFakeHost(colors: ThemeColors = COLORS) {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const typed: string[][] = [];
  host.onMessage(SessionMessageType.HELLO, () => ({ version: PROTOCOL_VERSION }));
  host.onMessage(WorkspaceMessageType.READ_THEME_COLORS, () => colors);
  host.onMessage(WorkspaceMessageType.RESOLVE_REFERENCES, ({ data }) => [`${data.path}.dependency`]);
  host.onMessage(WorkspaceMessageType.SEND_KEYS, ({ data }) => {
    typed.push(data.keys);
  });
  const stop = await runPlugin({
    transport: pluginEnd,
    onClosed() {}
  });
  return {
    host,
    typed,
    stop
  };
}

test("references and keys are asked of the host as written", async () => {
  const { typed, stop } = await startFakeHost();
  assert.deepEqual(await resolveReferences("/app/main.ts"), ["/app/main.ts.dependency"]);
  await sendKeys("control shift P", "ENTER");
  assert.deepEqual(typed, [["control shift P", "ENTER"]]);
  stop();
});

test("no keys are refused before they reach the host", async () => {
  const { typed, stop } = await startFakeHost();
  await assert.rejects(sendKeys());
  assert.deepEqual(typed, []);
  stop();
});

test("the theme's colours come back under every documented key, and nothing else passes", async () => {
  const complete = await startFakeHost({
    ...COLORS,
    [ThemeColorKey.SELECTION]: "#214283cc"
  });
  const colors = await readThemeColors();
  assert.deepEqual(Object.keys(colors).toSorted(), Object.values(ThemeColorKey).toSorted());
  assert.equal(colors.selection, "#214283cc");
  complete.stop();

  const { stop } = await startFakeHost({
    ...COLORS,
    [ThemeColorKey.CARET]: "red"
  });
  await assert.rejects(readThemeColors(), /malformed/u);
  stop();
  const withoutCaret = Object.fromEntries(Object.entries(COLORS).filter(([key]) => key !== ThemeColorKey.CARET));
  assert.ok(!colorsSchema.safeParse(withoutCaret).success);
});
