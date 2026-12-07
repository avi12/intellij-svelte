import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import path from "node:path";
import { test } from "node:test";

import { flushSync, unmount } from "svelte";
import * as compiler from "svelte/compiler";
import { z } from "zod";

import { createModuleGraph } from "#src/dev/native/module-graph.js";
import { moduleSource } from "#src/dev/native/module-source.js";
import { applyUpdate } from "#src/dev/native/swap.js";
import { mountOnTree } from "#src/dom/document.js";
import type { Frame } from "#src/messaging/frame.js";
import { jsonSchema } from "#src/messaging/json.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { commitSchema, OpKind } from "#src/protocol/names/ops.js";
import { createOpsHost } from "#src/renderer/ops-host.js";
import { mountingSurface } from "#src/renderer/surface-mount.js";
import type { TransportListener } from "#src/transport/transport.js";

import { installStateKeeping } from "./instances.ts";
import { createAdoptingTransport } from "./wire-ids.ts";

// Real compiled components, swapped as the dev server swaps them, in front of a host that keeps widgets as the IDE does.

const FOLDER = `${path.join(import.meta.dirname, "../../..").replaceAll("\\", "/")}/tooling/swap-state`;
const PANEL = `${FOLDER}/Panel.svelte`;
const ROW = `${FOLDER}/Row.svelte`;

function panelSource({ heading = "Todos", draft = "", limit = 5, extra = "" } = {}) {
  return `<script module>
  let opened = $state(0);
</script>
<script>
  import Row from "./Row.svelte";
  let draft = $state("${draft}");
  let limit = $state(${limit});
  let todos = $state([{ id: 1 }, { id: 2 }]);
  let selected = $state(null);
  const seen = $state({});
  let log = $state.raw([]);
  log = [...log, "start"];
  const steps = $state([]);
  steps.push("start");
  export function type(text) { draft = text; opened += 1; todos.unshift({ id: 3 }); selected = 2; seen.milk = true; steps.push("typed"); }
</script>
<panel>
  <label text="${heading}"></label>${extra}
  <textfield value={draft} oninput={event => (draft = event.value)}></textfield>
  <label>{draft}|{limit}|{todos.length}|{selected}|{opened}</label>
  <label>{Object.keys(seen)}|{log}|{steps}</label>
  <scrollpane>{#each todos as todo (todo.id)}<Row />{/each}</scrollpane>
  <textfield class="loose"></textfield>
</panel>`;
}

function rowSource(prefix: string) {
  return `<script>
  let { note = $bindable(""), tags = $bindable(["a",
    "b"]) } = $props();
  class Box { size = $state(1); }
  const box = new Box();
  let count = $state(0), other = $state({ deep: [] });
  const { wide, ...narrow } = $state({ wide: 1, tall: 2 });
  let doubled = $derived(count * 2);
  export function bump() { count += 1; tags = []; other = {}; box.size += wide + narrow.tall + doubled; }
</script>
{#if count >= 0}<button text="${prefix} {count}" onclick={() => { count += 1; note += "!"; }}></button>{/if}
<textfield value={note}></textfield>`;
}

const sources = new Map([
  [PANEL, panelSource()],
  [ROW, rowSource("row")]
]);

/** What the server does: compiles, then writes every specifier as the id or the URL it stands for. */
function served(id: string) {
  const code = moduleSource({
    id,
    source: sources.get(id) ?? "",
    root: FOLDER,
    compiler
  });
  return code.replaceAll(/(["'])(\.\/Row\.svelte|svelte\/[\w/-]+)\1/gu, (_match, _quote, specifier: string) =>
    JSON.stringify(specifier === "./Row.svelte" ? ROW : `external:${import.meta.resolve(specifier)}`)
  );
}

interface Widget {
  tag: string;
  properties: Map<string, unknown>;
  children: number[];
}

const widgets = new Map<number, Widget>();
let root = -1;
let listener: TransportListener | null = null;

// A host that applies commits as the IDE does: what the user types lives in the widget until the plugin sets it.
function apply(frame: Frame) {
  const data = "data" in frame ? frame.data : undefined;
  const commit = commitSchema.parse(data);
  for (const operation of commit.ops) {
    if (operation.op === OpKind.CREATE) {
      assert.ok(!widgets.has(operation.id), `created twice: ${operation.id}`);
      widgets.set(operation.id, {
        tag: operation.tag,
        properties: new Map(),
        children: []
      });
      continue;
    }

    const widget = widgets.get(operation.id);
    assert.ok(widget, `${operation.op} of a widget the host does not have: ${operation.id}`);

    if (operation.op === OpKind.SET) {
      widget.properties.set(operation.name, operation.value);
    } else if (operation.op === OpKind.UNSET) {
      widget.properties.delete(operation.name);
    } else if (operation.op === OpKind.CHILDREN) {
      widget.children = operation.children;
    } else if (operation.op === OpKind.DISPOSE) {
      widgets.delete(operation.id);
    }
  }

  root = commit.root?.id ?? root;
}

const adopting = createAdoptingTransport({
  send: apply,
  listen(next) {
    listener = next;
    return () => {};
  }
});
const { keepSurfaces } = installStateKeeping(adopting.adopt);
const queue: (() => void)[] = [];
const host = createOpsHost({
  send: commit =>
    adopting.transport.send({
      id: 0,
      type: MessageType.COMMIT,
      data: jsonSchema.parse(commit)
    }),
  schedule: flush => queue.push(flush)
});
const hostEventSchema = z.object({
  id: z.number(),
  name: z.string(),
  payload: z.unknown()
});
const eventSchema = z.object({ data: hostEventSchema });
adopting.transport.listen({
  message(value) {
    host.dispatch(eventSchema.parse(value).data);
  },
  malformed() {},
  closed() {}
});

function settle() {
  flushSync();
  while (queue.length > 0) {
    queue.shift()?.();
  }
}

/** The host's widgets of one tag, in the order they show. */
function shown(tag: string) {
  return below({
    tag,
    id: root
  });
}

function below({ tag, id }: { tag: string; id: number }) {
  const widget = widgets.get(id);
  if (!widget) {
    return [];
  }

  const inside: [number, Widget][] = widget.children.flatMap(child =>
    below({
      tag,
      id: child
    })
  );
  const found: [number, Widget][] = widget.tag === tag ? [[id, widget], ...inside] : inside;
  return found;
}

function textsOf({ tag, property = "text" }: { tag: string; property?: string }) {
  return shown(tag).map(([, widget]) => widget.properties.get(property));
}

function raise({ id, name, payload = {} }: { id: number; name: string; payload?: object }) {
  listener?.message(
    jsonSchema.parse({
      id: 1,
      type: MessageType.EVENT,
      data: {
        id,
        name,
        payload
      }
    })
  );
  settle();
}

const componentSchema = z.object({ default: z.custom<Parameters<typeof mountOnTree>[0]["component"]>() });
const exportsSchema = z.object({ type: z.custom<(text: string | number) => void>() });

interface LoadedPanel {
  graph: Awaited<ReturnType<typeof createModuleGraph>>;
  panel: unknown;
}

let loading: Promise<LoadedPanel> | undefined;

function loadPanel() {
  loading ??= (async () => {
    const graph = await createModuleGraph({
      fetchCode: async id => served(id),
      send() {}
    });
    registerHooks(graph.hooks);
    return {
      graph,
      panel: await graph.load(PANEL)
    };
  })();
  return loading;
}

test("an edit of a component keeps what the user typed, clicked and scrolled", async () => {
  const { graph, panel } = await loadPanel();
  const component = componentSchema.parse(panel).default;
  const target = host.renderer.createFragment();
  host.bindSurface({
    fragment: target,
    surface: "tool"
  });
  const instance = exportsSchema.parse(
    mountOnTree({
      component,
      props: {},
      renderer: host.renderer,
      target
    })
  );
  settle();

  async function edit({ id, source }: { id: string; source: string }) {
    sources.set(id, source);
    await applyUpdate({
      graph,
      boundaries: [
        {
          id,
          acceptedBy: id
        }
      ],
      invalidated: [id],
      modules: [
        {
          id,
          code: served(id)
        }
      ]
    });
    settle();
  }

  function status() {
    return textsOf({ tag: "label" }).at(-2);
  }

  function rest() {
    return textsOf({ tag: "label" }).at(-1);
  }

  instance.type("milk");
  settle();
  const rows = shown("button");
  raise({
    id: rows[1]?.[0] ?? -1,
    name: "click"
  });
  const fields = shown("textfield");
  // The user's text in a field the plugin never sets, and where they scrolled to
  fields.at(-1)?.[1].properties.set("typed", "half a word");
  shown("scrollpane")[0]?.[1].properties.set("scrolled", 40);
  assert.equal(status(), "milk|5|3|2|1");
  assert.deepEqual(textsOf({ tag: "button" }), ["row 0", "row 1", "row 0"]);

  await edit({
    id: PANEL,
    source: panelSource({
      heading: "Tasks",
      draft: "new initial",
      limit: 9,
      extra: "<button></button>"
    })
  });
  // Changed values stay; the untouched `limit` takes its new initial value
  assert.equal(status(), "milk|9|3|2|1");
  // What the script itself adds is added once
  assert.equal(rest(), "milk|start|start,typed");
  assert.equal(textsOf({ tag: "label" })[0], "Tasks");
  assert.deepEqual(textsOf({ tag: "button" }).slice(1), ["row 0", "row 1", "row 0"]);
  assert.deepEqual(
    textsOf({
      tag: "textfield",
      property: "value"
    }),
    ["milk", "", "!", "", undefined]
  );
  // The same widgets, so the text, the caret and the scroll are still the user's
  assert.deepEqual(
    shown("textfield").map(([id]) => id),
    fields.map(([id]) => id)
  );
  assert.equal(shown("textfield").at(-1)?.[1].properties.get("typed"), "half a word");
  assert.equal(shown("scrollpane")[0]?.[1].properties.get("scrolled"), 40);

  // A child's edit keeps each instance's own state, and events still reach the new code
  await edit({
    id: ROW,
    source: rowSource("item")
  });
  assert.deepEqual(textsOf({ tag: "button" }).slice(1), ["item 0", "item 1", "item 0"]);
  assert.deepEqual(
    textsOf({
      tag: "textfield",
      property: "value"
    }),
    ["milk", "", "!", "", undefined]
  );
  raise({
    id: shown("button")[2]?.[0] ?? -1,
    name: "click"
  });
  assert.deepEqual(textsOf({ tag: "button" }).slice(1), ["item 0", "item 2", "item 0"]);
  raise({
    id: shown("textfield")[0]?.[0] ?? -1,
    name: "input",
    payload: {
      value: "bread"
    }
  });
  assert.equal(status(), "bread|9|3|2|1");

  // A second edit of the parent, and a state whose kind changed starts over
  await edit({
    id: PANEL,
    source: panelSource({ limit: 9 }).replace('$state("")', "$state(7)")
  });
  assert.equal(status(), "7|9|3|2|1");
  assert.deepEqual(textsOf({ tag: "button" }), ["item 0", "item 2", "item 0"]);
  assert.equal(shown("textfield").at(-1)?.[1].properties.get("typed"), "half a word");

  // Every widget left behind was disposed
  const live = new Set(shown("panel").flatMap(() => [...widgets.keys()]));
  assert.equal(live.size, 1 + shown("label").length + 1 + shown("button").length + shown("textfield").length);
});

test("a plugin that starts again gives each surface what the user changed in it", async () => {
  const { default: component } = componentSchema.parse((await loadPanel()).panel);

  function open(surface: string) {
    const target = host.renderer.createFragment();
    host.bindSurface({
      fragment: target,
      surface
    });
    const instance = mountingSurface({
      surface,
      mount: () =>
        mountOnTree({
          component,
          props: {},
          renderer: host.renderer,
          target
        })
    });
    settle();
    return {
      type: exportsSchema.parse(instance).type,
      async close() {
        await unmount(instance);
        host.unbindSurface(target);
        settle();
      }
    };
  }

  const first = open("chat");
  // The edits above left `draft` a number
  first.type(41);
  settle();
  const typed = textsOf({ tag: "label" })[1];

  keepSurfaces();
  await first.close();
  const second = open("chat");

  assert.equal(textsOf({ tag: "label" })[1], typed);
  await second.close();
  const other = open("other");
  assert.notEqual(textsOf({ tag: "label" })[1], typed);
  await other.close();
});
