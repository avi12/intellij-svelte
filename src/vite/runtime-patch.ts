import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import { SETTLE_KEY } from "./settle-key.ts";

// Svelte's client runtime assumes a browser's events: one argument per
// handler, and a root listener that routes the delegated ones (here every
// event is listened to on its control). The host raises an event on the
// component itself with a payload, so the runtime is read with these
// edits, in memory, wherever it is loaded (the Vite plugin, the Node loader).
// A media query has no screen to ask, and svelte/motion makes one as it loads,
// before the DOM is installed: it matches nothing, and nothing changes.
// An anchor is matched by its tokens, whatever the whitespace between them
// (Svelte re-indents a function when it wraps it in a block). One that is gone
// fails loudly, naming the file and the Svelte release: it is a release the
// package has not been checked against (`bun run check:svelte-matrix`).

interface Edit {
  readonly from: string;
  readonly to: string;
  /** The edit is for releases that still have the anchor; a release without it needs none. */
  readonly isOptional?: boolean;
}

interface FilePatch {
  readonly file: string;
  readonly edits: readonly Edit[];
}

/** Where the development run finds the function that runs the effects of what is mounted again. */
export const REFRESH_KEY = "intellij-svelte.refresh";

/** Where the development run keeps what a redraw would lose; absent in a production build. */
export const STATE_KEY = "intellij-svelte.state";

// A rebound import is no signal, so nothing would run again by itself. Every render and block effect under a hot
// component, and the deriveds they read, is marked dirty; branches are left alone, since running one draws anew.
const REFRESH = `
const refreshable = new Set();
const failedDraws = [];
globalThis[Symbol.for(${JSON.stringify(SETTLE_KEY)})] = () => {
  flushSync();
  return failedDraws.splice(0)[0];
};
function invalidate(signals) {
  for (const signal of signals ?? []) {
    if ((signal.f & DERIVED) === 0) continue;
    set_signal_status(signal, DIRTY);
    invalidate(signal.deps);
  }
}
function rerun(effect) {
  for (let child = effect.first; child !== null; child = child.next) rerun(child);
  if ((effect.f & (RENDER_EFFECT | BLOCK_EFFECT | MANAGED_EFFECT)) === 0 || (effect.f & BRANCH_EFFECT) !== 0) return;
  invalidate(effect.deps);
  set_signal_status(effect, DIRTY);
  schedule_effect(effect);
}
globalThis[Symbol.for(${JSON.stringify(REFRESH_KEY)})] = () => flushSync(() => {
  Batch.ensure();
  for (const effect of refreshable) {
    if ((effect.f & DESTROYED) !== 0) refreshable.delete(effect);
    else rerun(effect);
  }
});
`;

// Svelte leaves an effect that read no signal out of the tree, since nothing could run it again. A rebound import
// can: without this, a constant shown on its own (the text of a `<Button>`, a prop) would never be drawn again.
// Only a development run has the function above, so a build keeps Svelte's pruning.
const KEEP_REFRESHABLE = `globalThis[Symbol.for(${JSON.stringify(REFRESH_KEY)})] !== undefined && (type & (RENDER_EFFECT | BLOCK_EFFECT | MANAGED_EFFECT)) !== 0 && (type & BRANCH_EFFECT) === 0`;

// A new version that throws as it is first drawn (a name not imported yet, a prop its parent does not pass yet) must
// not blank what is on screen: the version this instance showed before is drawn in its place, with the same state,
// until a later one draws.
const GUARDED_BRANCH = `
let shown;
const guarded = run => {
  const wanted = component;
  try {
    const made = branch(run);
    shown = good = wanted;
    wrapper[HMR].isBroken = false;
    return made;
  } catch (error) {
    const last = shown ?? good;
    if (last === wanted) throw error;
    console.error(error);
    failedDraws.push(error);
    wrapper[HMR].isBroken = true;
    component = last;
    try {
      return branch(run);
    } finally {
      component = wanted;
    }
  }
};`;

const patches: readonly FilePatch[] = [
  // A part that throws as it is drawn must cost only itself. Svelte gives up the whole flush, and what the flush had
  // yet to reach stays marked as waiting for it: those trees (another surface, say) are never updated again.
  {
    file: "internal/client/reactivity/batch.js",
    edits: [
      {
        from: "if (!this.#is_deferred()) this.discard(); throw e;",
        to: "console.error(e);",
        isOptional: true
      },
      // Older releases catch nothing there: the tree that threw is marked clean, as newer ones do
      {
        from: "this.#traverse_effect_tree(root, effects, render_effects);",
        to: "try { this.#traverse_effect_tree(root, effects, render_effects); } catch (error) { console.error(error); const left = [root]; while (left.length > 0) { const effect = left.pop(); effect.f = (effect.f & ~(DIRTY | MAYBE_DIRTY)) | CLEAN; for (let child = effect.first; child !== null; child = child.next) left.push(child); } }",
        isOptional: true
      },
      {
        from: "eager_block_effects = new Set(); update_effect(effect);",
        to: "eager_block_effects = new Set(); try { update_effect(effect); } catch (error) { console.error(error); }",
        isOptional: true
      }
    ]
  },
  {
    file: "internal/client/reactivity/effects.js",
    edits: [
      {
        from: "(e.f & EFFECT_PRESERVED) === 0",
        to: `(e.f & EFFECT_PRESERVED) === 0 && !(${KEEP_REFRESHABLE})`
      }
    ]
  },
  {
    file: "internal/client/dev/hmr.js",
    edits: [
      {
        from: "export function hmr(fn) {",
        to: [
          'import { BLOCK_EFFECT, BRANCH_EFFECT, DERIVED, DESTROYED, DIRTY, MANAGED_EFFECT, RENDER_EFFECT } from "#client/constants";',
          'import { Batch, flushSync, schedule_effect } from "../reactivity/batch.js";',
          'import { set_signal_status } from "../reactivity/status.js";',
          'import { component_context } from "../context.js";',
          'import { teardown } from "../reactivity/effects.js";',
          // Under its own name, since only newer releases import it here themselves
          'import { active_effect as hot_effect, untrack } from "../runtime.js";',
          REFRESH,
          "export function hmr(fn) {"
        ].join("\n")
      },
      {
        from: "const current = source(fn);",
        to: "const current = source(fn);\n\tlet good = fn;"
      },
      // Inside the wrapper only, so a build that draws no component hot drops all of it
      {
        from: "let component = {};",
        to: [
          "let component = {};",
          "const held = {};",
          `const hooks = globalThis[Symbol.for(${JSON.stringify(STATE_KEY)})]?.attach({ context: () => component_context, above: context => context.p, teardown, untrack });`,
          GUARDED_BRANCH
        ].join("\n\t\t")
      },
      {
        from: "if (effect) {",
        to: "if (effect) {\n\t\t\t\thooks?.leaving(held, anchor);"
      },
      {
        from: "effect = branch(() => {",
        to: "effect = guarded(() => {"
      },
      {
        // No semicolon: the oldest releases write the call as an argument
        from: "new.target ? new component(anchor, props) : component(anchor, props)",
        to: "hooks ? hooks.draw(held, () => component(anchor, props)) : component(anchor, props)"
      },
      {
        from: "if (ran) set_should_intro(true); });",
        to: "if (ran) set_should_intro(true);\n\t\t\t});\n\t\t\thooks?.drawn(held, anchor);"
      },
      {
        from: "if (component === (component = get(current))) {",
        to: "refreshable.add(hot_effect);\n\t\t\tif (component === (component = get(current))) {"
      }
    ]
  },
  {
    file: "reactivity/media-query.js",
    edits: [
      {
        from: "const q = window.matchMedia(final_query);",
        to: "const q = (globalThis.matchMedia ?? globalThis.window?.matchMedia)?.(final_query) ?? { matches: false, addEventListener() {}, removeEventListener() {} };"
      }
    ]
  },
  {
    file: "internal/client/dom/elements/events.js",
    edits: [
      {
        from: "function target_handler(/** @type {Event} */ event) {",
        to: "function target_handler(...args) {"
      },
      {
        from: "handle_event_propagation.call(dom, event);",
        to: ""
      },
      {
        from: "if (!event.cancelBubble) {",
        to: "{"
      },
      {
        from: "return handler?.call(this, event);",
        to: "return handler?.apply(this, args);"
      },
      {
        from: "export function handle_event_propagation(event) {",
        to: "export function handle_event_propagation() {}\nfunction unused_handle_event_propagation(event) {"
      },
      {
        from: "(element[event_symbol] ??= {})[event_name] = handler;",
        to: [
          "var listeners = (element[event_symbol] ??= {});",
          "if (listeners[event_name]) element.removeEventListener(event_name, listeners[event_name]);",
          "listeners[event_name] = handler == null ? undefined : create_event(event_name, element, handler);"
        ].join("\n\t")
      }
    ]
  },
  {
    file: "internal/client/render.js",
    edits: [
      {
        from: "var event_handle = (events) => {",
        to: "var event_handle = (events) => { return;"
      },
      {
        from: "for (var event_name of registered_events) {",
        to: "for (var event_name of []) {"
      }
    ]
  },
  {
    file: "internal/client/dom/operations.js",
    edits: [
      {
        from: "document.createElementNS(namespace ?? NAMESPACE_HTML, tag, options)",
        to: "document.createElement(tag)",
        isOptional: true
      }
    ]
  },
  {
    file: "internal/client/dom/elements/attributes.js",
    edits: [
      {
        from: "function handle(evt) {\n\t\t\t\t\tcurrent[key].call(this, evt);",
        to: "function handle(...args) {\n\t\t\t\t\tcurrent[key].apply(this, args);"
      }
    ]
  }
];

const RUNTIME_FOLDER = ["svelte", "src"].join("/");

const REGEXP_SPECIAL = /[.*+?^${}()|[\]\\]/gu;
const WHITESPACE_RUN = /\s+/u;

function anchorOf(text: string) {
  const tokens = text
    .trim()
    .split(WHITESPACE_RUN)
    .map(token => token.replaceAll(REGEXP_SPECIAL, String.raw`\$&`));
  return new RegExp(tokens.join(String.raw`\s+`), "u");
}

function versionOf(filename: string) {
  const location = filename.replace(/[?#].*$/u, "");
  const file = location.startsWith("file:") ? fileURLToPath(location) : location;
  const folder = file.slice(0, file.lastIndexOf(path.join("svelte", "src")) + "svelte".length);
  try {
    const manifest = z
      .object({
        version: z.string()
      })
      .parse(JSON.parse(readFileSync(path.join(folder, "package.json"), "utf8")));
    return manifest.version;
  } catch {
    return "unknown";
  }
}

function patchOf(filename: string) {
  const normalized = filename.replaceAll(path.sep, "/").replace(/[?#].*$/u, "");
  return patches.find(({ file }) => normalized.endsWith(`/${RUNTIME_FOLDER}/${file}`));
}

/**
 * Whether Svelte's client runtime file at `filename` is one the package reads
 * with edits.
 */
export function isPatchedRuntime(filename: string) {
  return patchOf(filename) !== undefined;
}

/**
 * The runtime file's source with the package's edits applied.
 *
 * @param options - The file's path, and its source as Svelte ships it.
 * @returns The edited source.
 * @throws {Error} When an edit's anchor is not in the source.
 */
export function patchSvelteRuntime({ filename, source }: { filename: string; source: string }) {
  const patch = patchOf(filename);
  if (!patch) {
    return source;
  }

  let patched = source;
  for (const { from, to, isOptional } of patch.edits) {
    const anchor = anchorOf(from);
    const isAnchorMissing = !anchor.test(patched);
    const isSkipped = isAnchorMissing && isOptional;
    if (isSkipped) {
      continue;
    }

    if (isAnchorMissing) {
      throw new Error(
        `intellij-svelte cannot read Svelte ${versionOf(filename)}: src/${patch.file} no longer has "${from.replaceAll(/\s+/gu, " ")}". This Svelte release is outside the range the package is checked against (the peer range in package.json); install one inside it, or run bun run check:svelte-matrix and add the release.`
      );
    }

    patched = patched.replace(anchor, () => to);
  }

  return patched;
}
