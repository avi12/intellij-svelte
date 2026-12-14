import assert from "node:assert/strict";
import { test } from "node:test";

import { WorkspaceMessageType } from "#src/protocol/areas/editor/workspace.js";
import { ClipboardMessageType } from "#src/protocol/areas/platform/clipboard.js";
import { NotificationsMessageType } from "#src/protocol/areas/ui/notifications.js";
import { createFakeIde } from "#src/testing/fake-ide.js";
import { Notification } from "#src/web-apis/notifications/notification.js";

import { ClipboardItem } from "./clipboard-item.ts";
import { clipboard } from "./clipboard.ts";
import { document } from "./document.ts";
import { queryLocalFonts } from "./fonts.ts";
import { open } from "./window.ts";

test("clipboard items travel by format, and what the clipboard cannot hold is refused", async () => {
  const ide = await createFakeIde();
  ide.answer(ClipboardMessageType.WRITE_CLIPBOARD, () => {});
  ide.answer(ClipboardMessageType.READ_CLIPBOARD_ITEMS, () => ({
    text: "a",
    png: "iVBO"
  }));
  await clipboard.write([
    new ClipboardItem({
      "text/plain": "a",
      "text/html": new Blob(["<b>a</b>"]),
      "image/png": new Blob([Buffer.from("iVBO", "base64")])
    })
  ]);
  assert.deepEqual(ide.sent(ClipboardMessageType.WRITE_CLIPBOARD), [
    {
      text: "a",
      html: "<b>a</b>",
      png: "iVBO"
    }
  ]);
  const [item] = await clipboard.read();
  assert.deepEqual(item?.types, ["text/plain", "image/png"]);
  assert.equal(await (await item.getType("text/plain")).text(), "a");
  await assert.rejects(item.getType("text/html"), { name: "NotFoundError" });
  await assert.rejects(clipboard.write([new ClipboardItem({ "audio/wav": "" })]), { name: "NotAllowedError" });
  await ide.stop();
});

test("open, fonts and the document follow the IDE", async () => {
  const ide = await createFakeIde();
  ide.answer(WorkspaceMessageType.OPEN_IN_BROWSER, () => {});
  ide.answer(WorkspaceMessageType.LIST_FONTS, () => [
    {
      family: "Arial",
      fullName: "Arial Bold",
      postscriptName: "Arial-BoldMT"
    },
    {
      family: "Fira Code",
      fullName: "Fira Code",
      postscriptName: "FiraCode"
    }
  ]);
  assert.equal(await open("https://svelte.dev/docs"), null);
  await assert.rejects(open("file:///etc/passwd"));
  const bold = await queryLocalFonts({ postscriptNames: ["Arial-BoldMT"] });
  assert.deepEqual(
    bold.map(({ style }) => style),
    ["Bold"]
  );

  const heard: string[] = [];
  function note({ type }: Event) {
    heard.push(type);
  }

  for (const type of ["visibilitychange", "focus", "blur"]) {
    document.addEventListener(type, note);
  }

  await ide.setWindowState({ isFocused: false });
  await ide.setWindowState({ isVisible: false });
  assert.equal(document.visibilityState, "hidden");
  assert.equal(document.hasFocus(), false);
  assert.deepEqual(heard, ["blur", "visibilitychange"]);
  await ide.setWindowState({
    isFocused: true,
    isVisible: true
  });
  await ide.stop();
});

test("a notification with the tag of an older one closes it", async () => {
  const ide = await createFakeIde();
  ide.answer(NotificationsMessageType.NOTIFY, () => {});
  ide.answer(NotificationsMessageType.CLOSE_NOTIFICATION, () => {});
  new Notification("first", { tag: "build" });
  new Notification("other", { tag: "test" });
  new Notification("second", { tag: "build" });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ide.sent(NotificationsMessageType.CLOSE_NOTIFICATION).length, 1);
  await ide.stop();
});
