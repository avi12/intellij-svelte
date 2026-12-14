import assert from "node:assert/strict";
import { request } from "node:http";
import { text } from "node:stream/consumers";
import { test } from "node:test";

import { WorkspaceMessageType } from "#src/protocol/areas/editor/workspace.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { identity } from "./identity.ts";

function postRedirect({ address, origin }: { address: string; origin: string }) {
  return new Promise<number | undefined>((resolve, reject) => {
    const sent = request(
      new URL("/oauth", address),
      {
        method: "POST",
        headers: {
          origin,
          "content-length": Buffer.byteLength(address)
        }
      },
      response => {
        text(response).then(() => resolve(response.statusCode), reject);
      }
    );
    sent.on("error", reject);
    sent.end(address);
  });
}

test("launchWebAuthFlow resolves the address the browser ends on, from its own page only", async () => {
  const opened = Promise.withResolvers<string>();
  const ide = await createFakeIde({
    answers: {
      [WorkspaceMessageType.OPEN_IN_BROWSER]: ({ data: { url } }) => opened.resolve(url)
    }
  });
  const flow = identity.launchWebAuthFlow({
    url: "https://example.com/authorize",
    interactive: true
  });
  assert.equal(await opened.promise, "https://example.com/authorize");
  const address = `${identity.getRedirectURL("/oauth")}?code=1#state=2`;
  assert.equal(
    await postRedirect({
      address,
      origin: "https://evil.example"
    }),
    404
  );
  await postRedirect({
    address,
    origin: new URL(address).origin
  });
  assert.equal(await flow, address);
  await ide.stop();
});
