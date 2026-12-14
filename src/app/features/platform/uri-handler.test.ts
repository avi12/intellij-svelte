import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import { uriHandlerKind } from "#src/pipeline/kinds/platform/uri-handler.js";
import { UriHandlerMessageType } from "#src/protocol/areas/platform/uri-handler.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { uriHandlerFeature } from "./uri-handler.ts";

const LINK = "jetbrains://webstorm/com.example.notes/open?id=7&title=a%20b#top";

test("run is given each link as a URL, and a throw travels back as the message the IDE shows", async () => {
  const seen: URL[] = [];
  const ide = await createFakeIde({
    features: [
      uriHandlerFeature({
        run(url) {
          if (url.searchParams.get("id") === "0") {
            throw new Error("No note 0");
          }

          seen.push(url);
        }
      })
    ]
  });
  assert.equal(await ide.host.sendMessage(UriHandlerMessageType.HANDLE_URI, { url: LINK }), null);
  assert.deepEqual(
    seen.map(({ protocol, host, pathname, hash, searchParams }) => [
      protocol,
      host,
      pathname,
      hash,
      searchParams.get("title")
    ]),
    [["jetbrains:", "webstorm", "/com.example.notes/open", "#top", "a b"]]
  );
  await assert.rejects(
    ide.host.sendMessage(UriHandlerMessageType.HANDLE_URI, { url: "jetbrains://webstorm/com.example.notes/open?id=0" }),
    /No note 0/u
  );
  await ide.stop();
});

test("uri-handler.ts declares the plugin's protocol command and runs its handler", async () => {
  const config = configSchema.parse({
    manifest: {
      id: "com.example.notes",
      name: "Notes",
      vendor: {
        name: "Example"
      },
      description: "Helps with notes."
    }
  });
  const { pluginXml, entryModule } = await bindKind(uriHandlerKind).plan({
    entrypoints: [
      {
        kind: uriHandlerKind.kind,
        name: "uri-handler",
        file: "/app/entrypoints/uri-handler.ts"
      }
    ],
    config,
    exportsOf: async () => ({
      uriHandler: {
        run: () => undefined
      }
    })
  });
  assert.match(pluginXml.extensions?.join("") ?? "", /<jbProtocolCommand implementation="[\w.]+HostUriHandler"/u);
  assert.deepEqual(entryModule.features, ["uriHandlerFeature(uriHandler)"]);
  assert.ok(uriHandlerKind.pattern.test("uri-handler"));
  assert.ok(!uriHandlerKind.pattern.test("open.uri-handler"));
});
