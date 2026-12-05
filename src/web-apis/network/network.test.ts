import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { test } from "node:test";

import { createReleaseScope } from "#src/ide/session.js";
import { createFakeIde } from "#src/testing/fake-ide.js";
import { ProxyMode, ProxyScheme } from "#src/web-apis/runtime/enums.js";

import { EventSource } from "./event-source.ts";
import { applyProxy, isProxied, proxyEnvironment } from "./fetch.ts";
import { EventSourceState } from "./ready-state.ts";

const PROXY = {
  mode: ProxyMode.FIXED_SERVERS,
  rules: {
    singleProxy: {
      scheme: ProxyScheme.HTTP,
      host: "proxy.test",
      port: 8080
    },
    bypassList: ["localhost", "127.0.0.1"]
  }
};

test("the IDE's proxy becomes Node's, and a replaced module's is undone", () => {
  assert.equal(proxyEnvironment(PROXY)?.HTTPS_PROXY, "http://proxy.test:8080");
  assert.equal(proxyEnvironment({ mode: ProxyMode.DIRECT }), null);
  const scope = createReleaseScope();
  scope.run(() => applyProxy(PROXY));
  scope.release();
  assert.ok(!isProxied());
});

test("EventSource receives events, and a replaced module's is closed", async () => {
  const server = createServer((_request, response) => {
    response.writeHead(200, { "content-type": "text/event-stream" });
    response.write("event: tick\r\ndata: 1\r\n\r\ndata: a\ndata: b\n\n");
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const ide = await createFakeIde();
  const scope = createReleaseScope();
  const source = scope.run(() => new EventSource(`http://127.0.0.1:${address.port}/`));
  const [message] = await once(source, "message");
  assert.ok(message instanceof MessageEvent);
  assert.equal(message.data, "a\nb");
  scope.release();
  assert.equal(source.readyState, EventSourceState.CLOSED);
  server.closeAllConnections();
  server.close();
  await ide.stop();
});
