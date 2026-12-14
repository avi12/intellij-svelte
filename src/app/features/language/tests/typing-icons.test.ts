import assert from "node:assert/strict";
import test from "node:test";

import { typingFeature } from "#src/app/features/language/editing/typing.js";
import { iconProviderFeature } from "#src/app/features/language/markers/file-icons.js";
import { TypingMessageType } from "#src/protocol/areas/language/completion/typing.js";
import { FileIconsMessageType } from "#src/protocol/areas/language/document/file-icons.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

const TYPED = {
  provider: "notes",
  path: "/a.md",
  languageId: "markdown",
  text: "x ",
  version: 1,
  offset: 2,
  typed: " "
};

test("typed: the next keystroke aborts the one before, whose edits are dropped", async () => {
  const slow = Promise.withResolvers<void>();
  const signals: AbortSignal[] = [];
  const edit = {
    start: 0,
    end: 0,
    text: "y"
  };
  const ide = await createFakeIde({
    features: [
      typingFeature({
        notes: {
          async onTyped(_event, signal) {
            signals.push(signal);

            if (signals.length === 1) {
              await slow.promise;
            }

            return [edit];
          }
        }
      })
    ]
  });
  const first = ide.host.sendMessage(TypingMessageType.TYPED, TYPED);
  const second = ide.host.sendMessage(TypingMessageType.TYPED, {
    ...TYPED,
    version: 2
  });
  assert.deepEqual(await second, { edits: [edit] });
  slow.resolve();
  assert.deepEqual(await first, { edits: [] });
  assert.equal(signals[0]?.aborted, true);
});

test("fileIcon: the provider's icon, and null for nothing", async () => {
  const ide = await createFakeIde({
    features: [
      iconProviderFeature({
        status: {
          run: ({ name }) => (name === "a.md" ? "AllIcons.General.TodoDefault" : undefined)
        }
      })
    ]
  });
  const file = {
    provider: "status",
    path: "/a.md",
    name: "a.md",
    isDirectory: false
  };
  assert.deepEqual(await ide.host.sendMessage(FileIconsMessageType.FILE_ICON, file), {
    icon: "AllIcons.General.TodoDefault"
  });
  assert.deepEqual(
    await ide.host.sendMessage(FileIconsMessageType.FILE_ICON, {
      ...file,
      name: "b.md"
    }),
    { icon: null }
  );
});
