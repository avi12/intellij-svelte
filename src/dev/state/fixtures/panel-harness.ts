import path from "node:path";
import { moduleSource } from "#src/dev/native/compiler/module-source.js";
import * as compiler from "svelte/compiler";
import type { TransportListener } from "#src/transport/transport.js";
import type { Frame } from "#src/messaging/frame.js";
import { commitSchema, OpKind } from "#src/protocol/names/ops.js";
import assert from "node:assert/strict";
import { createAdoptingTransport } from "#src/dev/state/wire-ids.js";
import { createOpsHost } from "#src/renderer/ops-host.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { jsonSchema } from "#src/messaging/json.js";
import { z } from "zod";
import { flushSync } from "svelte";
import type { mountOnTree } from "#src/dom/document.js";
import { createModuleGraph } from "#src/dev/native/loading/module-graph.js";
import { registerHooks } from "node:module";

// Real compiled components, swapped as the dev server swaps them, in front of a host that keeps widgets as the IDE does.

const FOLDER = `${path.join(import.meta.dirname, "../../../..").replaceAll("\\", "/")}/tooling/swap-state`;

export const PANEL = `${FOLDER}/Panel.svelte`;

export const ROW = `${FOLDER}/Row.svelte`;

const DEFAULT_LIMIT = 5;

/** The source of the panel component, with the parts an edit changes. */
export function panelSource({ heading = "Todos", draft = "", limit = DEFAULT_LIMIT, extra = "" } = {}) {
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

/** The source of the row component. */
export function rowSource(prefix: string) {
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

export const sources = new Map([
  [PANEL, panelSource()],
  [ROW, rowSource("row")]
]);

/** What the server does: compiles, then writes every specifier as the id or the URL it stands for. */
export function served(id: string) {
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

export const widgets = new Map<number, Widget>();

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

export const adopting = createAdoptingTransport({
  link: {
    send: apply,
    listen(next) {
      listener = next;
      return () => {};
    }
  }
});

const queue: (() => void)[] = [];

export const host = createOpsHost({
  send: commit =>
    adopting.transport.send({
      id: 0,
      type: RenderingMessageType.COMMIT,
      data: jsonSchema.parse(commit)
    }),
  schedule: flush => queue.push(flush)
});

const hostEventSchema = z.object({
  id: z.number(),
  name: z.string(),
  payload: z.unknown()
});

export const eventSchema = z.object({ data: hostEventSchema });

/** Runs everything the host has queued. */
export function settle() {
  flushSync();
  while (queue.length > 0) {
    queue.shift()?.();
  }
}

/** The host's widgets of one tag, in the order they show. */
export function shown(tag: string) {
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

/** One property of every widget with the tag. */
export function textsOf({ tag, property = "text" }: { tag: string; property?: string }) {
  return shown(tag).map(([, widget]) => widget.properties.get(property));
}

/** Raises an event of a widget, as the IDE does. */
export function raise({ id, name, payload = {} }: { id: number; name: string; payload?: object }) {
  listener?.message(
    jsonSchema.parse({
      id: 1,
      type: RenderingMessageType.EVENT,
      data: {
        id,
        name,
        payload
      }
    })
  );
  settle();
}

export const componentSchema = z.object({ default: z.custom<Parameters<typeof mountOnTree>[0]["component"]>() });

export const exportsSchema = z.object({ type: z.custom<(text: string | number) => void>() });

interface LoadedPanel {
  graph: Awaited<ReturnType<typeof createModuleGraph>>;
  panel: unknown;
}

let loading: Promise<LoadedPanel> | undefined;

/** Mounts the panel once and gives the same one to every test. */
export function loadPanel() {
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
