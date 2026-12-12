import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";

import { z } from "zod";

import { applyUpdate } from "#src/dev/native/engine/swap.js";
import { SKIP_UNDER_FUNCTION_FORMAT } from "#src/dev/native/function-format-skip.js";
import {
  componentSchema,
  host,
  loadPanel,
  PANEL,
  served,
  settle,
  sources,
  widgets
} from "#src/dev/state/fixtures/panel-harness.js";
import { mountOnTree } from "#src/dom/document.js";

const FRAGILE = `${path.posix.dirname(PANEL)}/Fragile.svelte`;

// Draws a part that throws at the first step, in the surface that is told to
const SOURCE = `<script module>
  export const shared = $state({ step: 0 });
</script>
<script>
  let { name, isFragile = false } = $props();
  function fail() { throw new Error("a part that cannot be drawn"); }
</script>
<panel>
  {#if isFragile && shared.step === 1}<label text={fail()}></label>{/if}
  <label text="{name} {shared.step}"></label>
</panel>`;

const fragileSchema = z.object({ shared: z.custom<{ step: number }>() });

function labels() {
  return [...widgets.values()].filter(widget => widget.tag === "label").map(widget => widget.properties.get("text"));
}

test(
  "a part that throws as it is drawn leaves every surface updating, its own included",
  { skip: SKIP_UNDER_FUNCTION_FORMAT },
  async context => {
    const reported = context.mock.method(console, "error", () => {});
    sources.set(FRAGILE, SOURCE);
    const { graph } = await loadPanel();
    const module = await graph.load(FRAGILE);
    const { shared } = fragileSchema.parse(module);
    for (const [name, isFragile] of [
      ["card", true],
      ["window", false]
    ] as const) {
      const target = host.renderer.createFragment();
      host.bindSurface({
        fragment: target,
        surface: name
      });
      mountOnTree({
        component: componentSchema.parse(module).default,
        props: {
          name,
          isFragile
        },
        renderer: host.renderer,
        target
      });
    }

    settle();

    shared.step = 1;
    settle();
    assert.ok(reported.mock.callCount() > 0);

    shared.step = 2;
    settle();

    assert.deepEqual(
      labels().toSorted((left, right) => String(left).localeCompare(String(right))),
      ["card 2", "window 2"]
    );
  }
);

test(
  "an edit that throws as it is drawn keeps what is shown, and the edit that fixes it applies",
  { skip: SKIP_UNDER_FUNCTION_FORMAT },
  async context => {
    const reported = context.mock.method(console, "error", () => {});
    const part = `${path.posix.dirname(PANEL)}/Part.svelte`;
    function version({ script = "", text = "part", markup = "" }) {
      return `<script>${script}</script><textfield value="${text}"></textfield>${markup}`;
    }

    sources.set(part, version({}));
    const { graph } = await loadPanel();
    const target = host.renderer.createFragment();
    host.bindSurface({
      fragment: target,
      surface: "part"
    });
    mountOnTree({
      component: componentSchema.parse(await graph.load(part)).default,
      props: {},
      renderer: host.renderer,
      target
    });
    settle();

    async function edit(parts: Parameters<typeof version>[0]) {
      sources.set(part, version(parts));
      await applyUpdate({
        graph,
        boundaries: [
          {
            id: part,
            acceptedBy: part
          }
        ],
        invalidated: [part],
        modules: [
          {
            id: part,
            code: served(part)
          }
        ]
      });
      settle();
    }

    function fields() {
      return [...widgets.values()]
        .filter(widget => widget.tag === "textfield")
        .map(widget => widget.properties.get("value"));
    }

    // In the script, then a name that is not imported yet, in the markup
    await assert.rejects(edit({ script: 'throw new Error("a broken edit");' }), /a broken edit/u);
    assert.deepEqual(fields(), ["part"]);
    await assert.rejects(edit({ markup: "<label text={missing.name}></label>" }), /missing is not defined/u);
    assert.deepEqual(fields(), ["part"]);
    assert.ok(reported.mock.callCount() > 0);

    await edit({ text: "fixed" });

    assert.deepEqual(fields(), ["fixed"]);
  }
);
