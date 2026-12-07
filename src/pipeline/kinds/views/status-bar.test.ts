import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";

import { statusBarKind, statusBarSurfaceKind } from "./status-bar.ts";

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example.todo",
    name: "Todo",
    vendor: {
      name: "Example"
    },
    description: "Keeps a list."
  }
});

function plan({ isSurface, exported }: { isSurface: boolean; exported: unknown }) {
  const kind = isSurface ? statusBarSurfaceKind : statusBarKind;
  return bindKind(kind).plan({
    entrypoints: [
      {
        kind: kind.kind,
        name: "todo-count",
        file: `/app/entrypoints/todo-count.statusbar.${isSurface ? "svelte" : "ts"}`
      }
    ],
    config: CONFIG,
    exportsOf: async () => ({ statusBar: exported })
  });
}

function contentOf(file: unknown) {
  assert.ok(typeof file === "object" && file !== null && "content" in file);
  return String(file.content);
}

test("a text widget needs only its file: the factory, its id and the generated class follow", async () => {
  const { pluginXml, entryModule, hostFiles } = await plan({
    isSurface: false,
    exported: {
      text: "Todo: 0"
    }
  });
  assert.deepEqual(pluginXml.extensions, [
    '<statusBarWidgetFactory id="com.example.todo.todo-count" implementation="com.avi12.intellijsvelte.generated.TodoCountStatusBarWidgetFactory"/>'
  ]);
  assert.ok(entryModule.features?.[0]?.includes('{ id: "com.example.todo.todo-count", widget: textStatusBar0 }'));
  const [entry] = Object.entries(hostFiles);
  assert.ok(entry?.[0].endsWith("TodoCountStatusBarWidgetFactory.kt"));
  assert.ok(contentOf(entry?.[1]).includes("hasSurface = false"));
});

test("anchor and position become the order of the extension", async () => {
  const { pluginXml } = await plan({
    isSurface: false,
    exported: {
      anchor: "position",
      position: "before"
    }
  });
  assert.ok(pluginXml.extensions?.[0]?.includes('order="before positionWidget"'));
});

test("a position without an anchor names the fix", async () => {
  await assert.rejects(
    plan({
      isSurface: false,
      exported: {
        position: "before"
      }
    }),
    /add an `anchor`/u
  );
});

test("a .statusbar.ts file that exports nothing says what to export", async () => {
  await assert.rejects(
    plan({
      isSurface: false,
      exported: undefined
    }),
    /export const statusBar = defineStatusBarWidget/u
  );
});

test("a .statusbar.svelte widget needs no export and opens its component", async () => {
  const { entryModule, hostFiles } = await plan({
    isSurface: true,
    exported: undefined
  });
  assert.ok(entryModule.features?.[0]?.includes("component: surfaceStatusBar0"));
  assert.ok(contentOf(Object.values(hostFiles)[0]).includes("hasSurface = true"));
});

// Kotlin that only a development run compiles, so no unit test of the host reaches it
test("a widget registered in a running IDE is told to the status bar", () => {
  const source = readFileSync(
    "host/src/main/kotlin/com/avi12/intellijsvelte/dev/internal/InternalNamedExtensions.kt",
    "utf8"
  );
  assert.match(source, /registerExtensions\(listOf\(descriptor\), plugin, listeners\)/u);
  assert.match(source, /listener\.notify\.run\(\)/u);
});
