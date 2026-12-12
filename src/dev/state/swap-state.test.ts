import assert from "node:assert/strict";
import { test } from "node:test";

import { unmount } from "svelte";

import { applyUpdate } from "#src/dev/native/engine/swap.js";
import { SKIP_UNDER_FUNCTION_FORMAT } from "#src/dev/native/function-format-skip.js";
import {
  adopting,
  componentSchema,
  eventSchema,
  exportsSchema,
  host,
  loadPanel,
  PANEL,
  panelSource,
  raise,
  ROW,
  rowSource,
  served,
  settle,
  shown,
  sources,
  textsOf,
  widgets
} from "#src/dev/state/fixtures/panel-harness.js";
import { mountOnTree } from "#src/dom/document.js";
import { mountingSurface } from "#src/renderer/surface-mount.js";

import { installStateKeeping } from "./instances.ts";

const { keepSurfaces } = installStateKeeping(adopting.adopt);

adopting.transport.listen({
  message(value) {
    host.dispatch(eventSchema.parse(value).data);
  },
  malformed() {},
  closed() {}
});

test(
  "an edit of a component keeps what the user typed, clicked and scrolled",
  { skip: SKIP_UNDER_FUNCTION_FORMAT },
  async () => {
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
  }
);

test(
  "a plugin that starts again gives each surface what the user changed in it",
  { skip: SKIP_UNDER_FUNCTION_FORMAT },
  async () => {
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
  }
);
