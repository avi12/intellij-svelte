import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import path from "node:path";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";

import { flushSync } from "svelte";
import * as compiler from "svelte/compiler";
import { z } from "zod";

import { applyUpdate } from "#src/dev/native/engine/swap.js";
import { SKIP_UNDER_FUNCTION_FORMAT } from "#src/dev/native/function-format-skip.js";
import { createModuleGraph } from "#src/dev/native/loading/module-graph.js";
import { installStateKeeping } from "#src/dev/state/instances.js";
import { mountOnTree } from "#src/dom/document.js";
import { createOpsHost } from "#src/renderer/ops-host.js";

import { heldImports } from "./held-imports.ts";
import { moduleSource } from "./module-source.ts";

// A component that takes an object from a module as it starts, as a tool window does with the plugin's shared
// instance: an edit that makes a new one must reach what is on screen.

const ROOT = path.join(import.meta.dirname, "../../../..").replaceAll("\\", "/");
const FOLDER = `${ROOT}/tooling/held`;
const PANEL = `${FOLDER}/Panel.svelte`;
const PLUGIN = `${FOLDER}/plugin.ts`;

const PANEL_SOURCE = `<script>
  import { plugin } from "./plugin";
  let name = $state("loading");
  let status = $state("loading");
  let typed = $state("");
  void plugin.ready().then(running => { name = running.name; });
  $effect(() => { status = plugin.status; });
  export function type(text) { typed = text; }
</script>
<label>{name}</label><label>{status}</label><label>{typed}</label>`;

function pluginSource(version: string) {
  return `export const plugin = { status: "${version} status", ready: async () => ({ name: "${version} name" }) };`;
}

function served({ id, source }: { id: string; source: string }) {
  const code =
    id === PLUGIN
      ? source
      : moduleSource({
          id,
          source,
          root: FOLDER,
          compiler
        });
  return code.replaceAll(/(["'])(\.\/[\w.]+|svelte\/[\w/-]+)\1/gu, (_match, _quote, specifier: string) =>
    JSON.stringify(specifier === "./plugin" ? PLUGIN : `external:${import.meta.resolve(specifier)}`)
  );
}

test("the imports a script reads as it starts are the ones its effects and calls name", () => {
  const source = `<script lang="ts">
    import { started, followed, clicked, derived, templated, type Shape } from "./a";
    let value: Shape = $state();
    const doubled = $derived(derived(value));
    started.ready().then(next => { value = next; });
    $effect(() => load());
    function load() { followed(); }
    function click() { clicked(); }
  </script>
  <button onclick={click}>{templated}</button>`;

  assert.deepEqual(
    [
      ...heldImports({
        source,
        compiler
      })
    ].sort(),
    ["followed", "started"]
  );
});

test(
  "an edit of a module a component read as it started runs it again, keeping what was typed",
  { skip: SKIP_UNDER_FUNCTION_FORMAT },
  async () => {
    installStateKeeping(() => {});
    const sources = new Map([
      [PANEL, PANEL_SOURCE],
      [PLUGIN, pluginSource("first")]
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
    const component = z.object({ default: z.custom<Parameters<typeof mountOnTree>[0]["component"]>() });
    const host = createOpsHost({
      send() {},
      schedule: flush => flush()
    });
    const target = host.renderer.createFragment();
    const instance = z.object({ type: z.custom<(text: string) => void>() }).parse(
      mountOnTree({
        component: component.parse(await graph.load(PANEL)).default,
        props: {},
        renderer: host.renderer,
        target
      })
    );
    async function shown() {
      await setImmediate();
      flushSync();
      return JSON.stringify(target, (key, value: unknown) =>
        key === "parent" || key === "__svelte_meta" ? undefined : value
      );
    }

    instance.type("my draft");
    assert.match(await shown(), /first name.*first status.*my draft/u);

    for (const version of ["second", "third"]) {
      await applyUpdate({
        graph,
        boundaries: [
          {
            id: PLUGIN,
            acceptedBy: PANEL
          }
        ],
        invalidated: [PLUGIN],
        modules: [
          {
            id: PLUGIN,
            code: pluginSource(version)
          }
        ]
      });

      assert.match(await shown(), new RegExp(`${version} name.*${version} status.*my draft`, "u"));
    }
  }
);
