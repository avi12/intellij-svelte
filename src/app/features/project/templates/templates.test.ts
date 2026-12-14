import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import Counter from "#src/app/fixtures/Counter.svelte";
import { liveFixture } from "#src/dev/server/live/live-fixture.js";
import { openDevelopmentSession, runPluginInDevelopment } from "#src/dev/server/session.js";
import type { Frame } from "#src/messaging/frame.js";
import type { TemplateOptions } from "#src/pipeline/kinds/project/template.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { TemplatesMessageType } from "#src/protocol/areas/project/templates.js";
import { ActionsMessageType } from "#src/protocol/areas/ui/actions.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { createIdeLink } from "#src/protocol/link.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import { OpKind } from "#src/protocol/names/ops.js";
import { Tag } from "#src/protocol/names/tag.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { fileTemplatesFeature } from "./file-templates.ts";
import { projectTemplatesFeature } from "./project-templates.ts";

function template({ title, file }: { title: string; file: string }) {
  const options: TemplateOptions = {
    title,
    values: {
      name: "todo"
    },
    validate: ({ name }) => (name ? null : "Name it"),
    generate: ({ values, directory }) => ({ [file]: `${String(values["name"])} in ${directory}` })
  };
  return {
    component: Counter,
    options
  };
}

test("templates added, edited and removed apply to a development run without restarting the app", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const states: {
    template: string;
    error: string | null;
  }[] = [];
  let dialogs = 0;
  host.onMessage(SessionMessageType.HELLO, () => ({ version: PROTOCOL_VERSION }));
  host.onMessage(RenderingMessageType.COMMIT, ({ data }) => {
    dialogs += data.ops.filter(operation => operation.op === OpKind.CREATE && operation.tag === Tag.DIALOG).length;
  });
  host.onMessage(TemplatesMessageType.TEMPLATE_STATE, ({ data }) => {
    states.push(data);
  });
  openDevelopmentSession({
    transport: pluginEnd,
    reload() {}
  });

  function generate(name: string) {
    return host.sendMessage(TemplatesMessageType.GENERATE_TEMPLATE, {
      template: name,
      directory: "/new"
    });
  }

  await runPluginInDevelopment({
    liveFeatures: [
      liveFixture(
        projectTemplatesFeature({
          app: template({
            title: "App",
            file: "a.txt"
          })
        })
      )
    ]
  });
  await host.sendMessage(RenderingMessageType.SURFACE_OPENED, { surface: "projecttemplate:app" });
  await delay(0);
  assert.deepEqual(states.at(-1), {
    template: "app",
    error: null
  });
  assert.deepEqual((await generate("app")).files, [
    {
      path: "a.txt",
      content: "todo in /new"
    }
  ]);

  // One template edited, one added
  await runPluginInDevelopment({
    liveFeatures: [
      liveFixture(
        projectTemplatesFeature({
          app: template({
            title: "App",
            file: "b.txt"
          }),
          library: template({
            title: "Library",
            file: "../escape"
          })
        })
      )
    ]
  });
  assert.equal((await generate("app")).files[0]?.path, "b.txt");
  await assert.rejects(generate("library"), /cannot write/u);

  // The first removed, and a new-file wizard added
  await runPluginInDevelopment({
    liveFeatures: [
      liveFixture(
        fileTemplatesFeature({
          "id.new.store": template({
            title: "Store",
            file: "s.ts"
          })
        })
      )
    ]
  });
  await assert.rejects(generate("app"));
  await host.sendMessage(ActionsMessageType.ACTION_PERFORMED, {
    actionId: "id.new.store",
    context: {
      path: import.meta.dirname,
      selectedPaths: [],
      selectionStart: null,
      selectionEnd: null,
      place: null,
      isSelected: null
    }
  });
  await delay(0);
  assert.equal(dialogs, 1);

  // And removed again
  await runPluginInDevelopment({});
  await assert.rejects(
    host.sendMessage(ActionsMessageType.ACTION_PERFORMED, {
      actionId: "id.new.store",
      context: {
        path: null,
        selectedPaths: [],
        selectionStart: null,
        selectionEnd: null,
        place: null,
        isSelected: null
      }
    }),
    /no handler/u
  );
  globalThis.intellijSvelteDevelopmentSession?.running?.stop();
});
