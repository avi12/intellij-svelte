import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import path from "node:path";
import { test } from "node:test";

import { flushSync } from "svelte";
import * as compiler from "svelte/compiler";
import { z } from "zod";

import { applyUpdate } from "#src/dev/native/engine/swap.js";
import { SKIP_UNDER_FUNCTION_FORMAT } from "#src/dev/native/function-format-skip.js";
import { createModuleGraph } from "#src/dev/native/loading/module-graph.js";
import { mountOnTree } from "#src/dom/document.js";
import { createOpsHost } from "#src/renderer/ops-host.js";

import { moduleSource } from "./module-source.ts";

// The runtime and the compiled code of a component, driven in this process as the server would drive them.

const ROOT = path.join(import.meta.dirname, "../../../..").replaceAll("\\", "/");
const FOLDER = `${ROOT}/tooling/rebind`;
const PANEL = `${FOLDER}/Panel.svelte`;
const FORMAT = `${FOLDER}/format.ts`;
const STORE = `${FOLDER}/store.svelte.ts`;
const BOX = `${FOLDER}/Box.svelte`;

// A component that only passes through what it is given, as a widget such as `<Button>` does
const BOX_SOURCE = `<script>
  let { heading, children } = $props();
</script>
<label>heading {heading}</label><div>{@render children()}</div>`;

const PANEL_SOURCE = `<script>
  import { format, TITLE } from "./format";
  // The names the hot block's own code would otherwise take
  import { current, data, index, isStale, made, module, previous, setters, used } from "./format";
  import { store, press } from "./store.svelte";
  import Box from "./Box.svelte";
  let count = $state(0);
  let loud = $derived(TITLE.toUpperCase());
  export function bump() { count += 1; press(); }
</script>
<label>{TITLE}</label><label>{format(count)}</label><label>{store.presses}</label><label {...{ title: format("spread") }}></label>
<Box heading={TITLE}>child {TITLE}</Box>{#if TITLE === "second title"}<label>branch drawn</label>{/if}<label>{loud}</label><label>{[current, data, index, isStale, made, module, previous, setters, used].join()}</label>`;

function storeSource(step: number) {
  return `export const store = $state({ presses: 0 });
export function press() { store.presses += ${step}; }`;
}

function formatSource(word: string) {
  const names = ["current", "data", "index", "isStale", "made", "module", "previous", "setters", "used"];
  return `${names.map(name => `export const ${name} = "${word} ${name}";`).join(" ")}
export const TITLE = "${word} title";
export function format(count) { return "${word} " + count; }`;
}

/** What the server does: compiles, then writes every specifier as the id or the URL it stands for. */
function served({ id, source }: { id: string; source: string }) {
  const code =
    id === FORMAT
      ? source
      : moduleSource({
          id,
          source,
          root: FOLDER,
          compiler
        });
  return code.replaceAll(/(["'])(\.\/[\w.]+|svelte\/[\w/-]+)\1/gu, (_match, _quote, specifier: string) => {
    const files: Record<string, string> = {
      "./format": FORMAT,
      "./store.svelte": STORE,
      "./Box.svelte": BOX
    };
    return JSON.stringify(files[specifier] ?? `external:${import.meta.resolve(specifier)}`);
  });
}

const componentSchema = z.object({ default: z.custom<Parameters<typeof mountOnTree>[0]["component"]>() });
const exportsSchema = z.object({ bump: z.custom<() => void>() });

test(
  "an edit of an imported module keeps the component and the rune state it shows",
  { skip: SKIP_UNDER_FUNCTION_FORMAT },
  async () => {
    const sources = new Map([
      [PANEL, PANEL_SOURCE],
      [FORMAT, formatSource("first")],
      [STORE, storeSource(1)],
      [BOX, BOX_SOURCE]
    ]);
    const graph = await createModuleGraph({
      fetchCode: async id =>
        served({
          id,
          source: sources.get(id) ?? ""
        }),
      send() {}
    });
    registerHooks(graph.hooks);
    const component = componentSchema.parse(await graph.load(PANEL)).default;

    const sent: string[] = [];
    const host = createOpsHost({
      send: commit => sent.push(JSON.stringify(commit)),
      schedule: flush => flush()
    });
    const target = host.renderer.createFragment();
    const instance = exportsSchema.parse(
      mountOnTree({
        component,
        props: {},
        renderer: host.renderer,
        target
      })
    );
    function shown() {
      flushSync();
      // Svelte hangs its dev metadata, which refers back to itself, on every node
      return JSON.stringify(target, (key, value: unknown) =>
        key === "parent" || key === "__svelte_meta" ? undefined : value
      );
    }

    instance.bump();
    assert.match(shown(), /first title.*first 1/u);

    async function edit({ id, source }: { id: string; source: string }) {
      sources.set(id, source);
      await applyUpdate({
        graph,
        boundaries: [
          {
            id,
            acceptedBy: PANEL
          }
        ],
        invalidated: [id],
        modules: [
          {
            id,
            code: served({
              id,
              source
            })
          }
        ]
      });
    }

    await edit({
      id: FORMAT,
      source: formatSource("second")
    });
    assert.match(shown(), /second title.*second 1/u);
    // Each of these reads the constant in an effect of its own, with no state beside it
    assert.match(shown(), /heading .*second title.*child second title/u);
    assert.match(shown(), /branch drawn/u);
    assert.match(shown(), /SECOND TITLE/u);
    assert.match(shown(), /second current,second data,second index,second isStale,second made,second module/u);
    // A spread is applied by a managed effect, not a render effect
    assert.match(sent.join(), /second spread/u);

    await edit({
      id: STORE,
      source: storeSource(10)
    });
    instance.bump();
    assert.match(shown(), /second 2.*"11"/u);
  }
);
