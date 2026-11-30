import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { runPlugin } from "#src/app/run-plugin.js";
import type { Frame } from "#src/messaging/frame.js";
import { ThemeColorKey } from "#src/protocol/areas/editor/workspace.js";
import type { ThemeColors } from "#src/protocol/areas/editor/workspace.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MessageType, PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import { MESSAGE_SCHEMAS } from "#src/protocol/schemas/schemas.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { listFonts, onFilesChanged, openInBrowser, readThemeColors, resolveReferences, sendKeys } from "./workspace.ts";

const colorsSchema = MESSAGE_SCHEMAS[MessageType.READ_THEME_COLORS].returns;
const COLORS = colorsSchema.parse(Object.fromEntries(Object.values(ThemeColorKey).map(key => [key, "#2b2d30"])));

async function startFakeHost(colors: ThemeColors = COLORS) {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const watching: boolean[] = [];
  const typed: string[][] = [];
  const opened: string[] = [];
  host.onMessage(MessageType.HELLO, () => ({ version: PROTOCOL_VERSION }));
  host.onMessage(MessageType.WATCH_FILES, ({ data }) => {
    watching.push(data.isWatching);
  });
  host.onMessage(MessageType.LIST_FONTS, () => ["Arial", "Fira Code"]);
  host.onMessage(MessageType.READ_THEME_COLORS, () => colors);
  host.onMessage(MessageType.RESOLVE_REFERENCES, ({ data }) => [`${data.path}.dependency`]);
  host.onMessage(MessageType.SEND_KEYS, ({ data }) => {
    typed.push(data.keys);
  });
  host.onMessage(MessageType.OPEN_IN_BROWSER, ({ data }) => {
    opened.push(data.url);
  });
  const stop = await runPlugin({
    transport: pluginEnd,
    onClosed() {}
  });
  return {
    host,
    watching,
    typed,
    opened,
    stop
  };
}

test("the host watches files from the first listener to the last, and each report reaches every listener", async () => {
  const { host, watching, stop } = await startFakeHost();
  const first: string[][] = [];
  const second: string[][] = [];
  const stopFirst = onFilesChanged(({ paths }) => first.push(paths));
  const stopSecond = onFilesChanged(({ paths }) => second.push(paths));
  await delay(0);
  assert.deepEqual(watching, [true]);
  await host.sendMessage(MessageType.FILES_CHANGED, { paths: ["/app/a.ts", "/app/b.ts"] });
  stopFirst();
  stopFirst();
  await host.sendMessage(MessageType.FILES_CHANGED, { paths: ["/app/c.ts"] });
  assert.deepEqual(first, [["/app/a.ts", "/app/b.ts"]]);
  assert.deepEqual(second, [["/app/a.ts", "/app/b.ts"], ["/app/c.ts"]]);
  await delay(0);
  assert.deepEqual(watching, [true]);
  stopSecond();
  await delay(0);
  assert.deepEqual(watching, [true, false]);
  await assert.rejects(host.sendMessage(MessageType.FILES_CHANGED, { paths: [] }));
  onFilesChanged(() => {})();
  await delay(0);
  assert.deepEqual(watching, [true, false, true, false]);
  stop();
});

test("a plugin that stops while it listens tells the host to stop watching, and the next run starts clean", async () => {
  const firstRun = await startFakeHost();
  const heard: string[][] = [];
  onFilesChanged(({ paths }) => heard.push(paths));
  await delay(0);
  firstRun.stop();
  await delay(0);
  assert.deepEqual(firstRun.watching, [true, false]);

  const secondRun = await startFakeHost();
  await assert.rejects(secondRun.host.sendMessage(MessageType.FILES_CHANGED, { paths: ["/app/a.ts"] }));
  assert.deepEqual(heard, []);
  assert.deepEqual(secondRun.watching, []);
  secondRun.stop();
});

test("fonts, references, keys and pages are asked of the host as written", async () => {
  const { typed, opened, stop } = await startFakeHost();
  assert.deepEqual(await listFonts(), ["Arial", "Fira Code"]);
  assert.deepEqual(await resolveReferences("/app/main.ts"), ["/app/main.ts.dependency"]);
  await sendKeys("control shift P", "ENTER");
  assert.deepEqual(typed, [["control shift P", "ENTER"]]);
  await openInBrowser("https://svelte.dev/docs");
  assert.deepEqual(opened, ["https://svelte.dev/docs"]);
  stop();
});

test("no keys, and an address that is not the web's, are refused before they reach the host", async () => {
  const { typed, opened, stop } = await startFakeHost();
  await assert.rejects(sendKeys());
  for (const url of ["file:///etc/passwd", "javascript:alert(1)", "not a url"]) {
    await assert.rejects(openInBrowser(url), url);
  }

  assert.deepEqual(typed, []);
  assert.deepEqual(opened, []);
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
