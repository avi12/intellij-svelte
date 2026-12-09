import assert from "node:assert/strict";
import { test } from "node:test";

import { connectIde, IdeNotConnectedError } from "#src/ide/connection.js";
import { requestFrameSchema } from "#src/messaging/frame.js";
import type { Frame } from "#src/messaging/frame.js";
import { MessagingError } from "#src/messaging/messaging.js";
import { createIdeLink } from "#src/protocol/link.js";
import { createFakeIde } from "#src/testing/fake-ide.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { credentials, PasswordCredential } from "./credentials.ts";

const SECRET = "s3cr3t-value";
const token = new PasswordCredential({
  id: "token",
  password: SECRET
});

test("a credential is kept, read back and forgotten", async () => {
  const ide = await createFakeIde();
  const { secrets } = ide.keepStorage();
  const request = {
    password: true,
    id: "token"
  } as const;
  assert.equal(await credentials.get(request), null);
  assert.equal(await credentials.get({ password: true }), null);
  await credentials.store(token);
  assert.equal(secrets.get("token"), SECRET);
  assert.deepEqual(await credentials.get(request), token);
  assert.deepEqual(await credentials.get({ password: true }), token);
  await credentials.delete("token");
  assert.equal(await credentials.get(request), null);
  assert.equal(secrets.size, 0);
  await ide.stop();
});

test("a credential needs an id and a password, and the refusal does not repeat them", () => {
  assert.throws(
    () =>
      new PasswordCredential({
        id: "",
        password: SECRET
      }),
    (error: Error) => error instanceof TypeError && !error.message.includes(SECRET)
  );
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
    credentials.get({
      password: true,
      id: "token"
    }),
    (error: Error) => error instanceof MessagingError && !error.message.includes(SECRET)
  );
  connectIde(null);
});

test("credentials need the IDE", async () => {
  await assert.rejects(credentials.store(token), IdeNotConnectedError);
});
