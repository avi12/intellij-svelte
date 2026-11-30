import assert from "node:assert/strict";
import { test } from "node:test";

import { connectIde, IdeNotConnectedError } from "#src/ide/connection.js";
import { requestFrameSchema } from "#src/messaging/frame.js";
import type { Frame } from "#src/messaging/frame.js";
import { MessagingError } from "#src/messaging/messaging.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { secrets } from "./secrets.ts";

const SECRET = "s3cr3t-value";

function startFakeHost() {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const kept = new Map<string, string>();
  host.onMessage(MessageType.READ_SECRET, ({ data: { key } }) => kept.get(key) ?? null);
  host.onMessage(MessageType.WRITE_SECRET, ({ data: { key, value } }) => {
    if (value === null) {
      kept.delete(key);
    } else {
      kept.set(key, value);
    }
  });
  connectIde(
    createIdeLink({
      transport: pluginEnd,
      onClosed() {}
    })
  );
  return {
    host,
    kept,
    stop() {
      connectIde(null);
      host.close();
    }
  };
}

test("a secret is kept, read back and forgotten", async () => {
  const { kept, stop } = startFakeHost();
  assert.equal(await secrets.get("token"), null);
  await secrets.set("token", SECRET);
  assert.equal(kept.get("token"), SECRET);
  assert.equal(await secrets.get("token"), SECRET);
  await secrets.delete("token");
  assert.equal(await secrets.get("token"), null);
  assert.equal(kept.size, 0);
  await secrets.delete("token");
  stop();
});

test("an answer in another shape is refused without repeating the value", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  // A host that answers with what is not text, sent below the schemas.
  hostEnd.listen({
    message(value) {
      hostEnd.send({
        id: requestFrameSchema.parse(value).id,
        response: {
          leaked: SECRET
        }
      });
    },
    malformed() {},
    closed() {}
  });
  connectIde(
    createIdeLink({
      transport: pluginEnd,
      onClosed() {}
    })
  );
  await assert.rejects(
    secrets.get("token"),
    (error: Error) => error instanceof MessagingError && !error.message.includes(SECRET)
  );
  await assert.rejects(secrets.set("", SECRET), (error: Error) => !error.message.includes(SECRET));
  connectIde(null);
});

test("secrets need the IDE", () => {
  assert.throws(() => secrets.get("token"), IdeNotConnectedError);
});
