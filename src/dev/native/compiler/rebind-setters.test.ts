import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import path from "node:path";
import { test } from "node:test";

import * as compiler from "svelte/compiler";
import { z } from "zod";

import { applyUpdate } from "#src/dev/native/engine/swap.js";
import "#src/dev/native/es-module-format.js";
import { createModuleGraph } from "#src/dev/native/loading/module-graph.js";

import { moduleSource } from "./module-source.ts";

// A component's versions each register a setter that rebinds its imports. Only the version on screen and the newest
// can be drawn, so only theirs may stay: each one kept holds the whole of its version alive. A file of its own: Node
// keeps an ES module by its URL, and the graph numbers its versions from one, so a second graph in one process would
// import the first one's modules.

const ROOT = path.join(import.meta.dirname, "../../../..").replaceAll("\\", "/");
const FOLDER = `${ROOT}/tooling/rebind-setters`;
const PANEL = `${FOLDER}/Panel.svelte`;
const FORMAT = `${FOLDER}/format.ts`;
const EDITS = 20;
/** The version on screen, and the newest, which the next redraw puts there. */
const MAX_SETTERS = 2;

function panelSource(markup: string) {
  return `<script module>
  import { TITLE } from "./format";
  export function title() { return TITLE; }
</script>
<label>{TITLE}</label>${markup}`;
}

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
  return code.replaceAll(/(["'])(\.\/[\w.]+|svelte\/[\w/-]+)\1/gu, (_match, _quote, specifier: string) =>
    JSON.stringify(specifier === "./format" ? FORMAT : `external:${import.meta.resolve(specifier)}`)
  );
}

const panelSchema = z.object({ title: z.custom<() => string>(value => typeof value === "function") });
const dataSchema = z.object({ setters: z.set(z.unknown()) });

test("a component edited many times keeps the setters of the version on screen and of the newest alone", async () => {
  const sources = new Map([
    [PANEL, panelSource("")],
    [FORMAT, `export const TITLE = "first";`]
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
  const first = panelSchema.parse(await graph.load(PANEL));
  function setters() {
    return dataSchema.parse(graph.dataOf(PANEL)).setters.size;
  }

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

  // The same code again: the wrapper keeps drawing the first version, whose imports must still be rebound
  for (let count = 0; count < EDITS; count += 1) {
    await edit({
      id: PANEL,
      source: panelSource("")
    });
  }

  assert.ok(setters() <= MAX_SETTERS, `${setters()} setters after ${EDITS} edits that left the panel as it was`);
  await edit({
    id: FORMAT,
    source: `export const TITLE = "second";`
  });
  assert.equal(first.title(), "second", "the version on screen was not rebound");

  for (let count = 1; count <= EDITS; count += 1) {
    await edit({
      id: PANEL,
      source: panelSource(`<label>edit ${count}</label>`)
    });
  }

  assert.ok(setters() <= MAX_SETTERS, `${setters()} setters after ${EDITS} edits of the panel`);
  await edit({
    id: FORMAT,
    source: `export const TITLE = "third";`
  });
  assert.equal(panelSchema.parse(await graph.load(PANEL)).title(), "third", "the newest version was not rebound");
});
