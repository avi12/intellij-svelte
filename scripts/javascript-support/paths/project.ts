import { mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { MODULE_FILES } from "#scripts/javascript-support/syntax/modules.ts";

import { COMPONENTS, type Source } from "./sources.ts";

export const FRAMEWORK_ROOT = path.resolve(import.meta.dirname, "..", "..", "..");
export const ENTRY = "main.ts";
const REMOVE_RETRIES = 20;

const GLOBALS = `/** Tells the harness what a source answers. */
declare function report(key: string, version: number, run: () => unknown): void;
/** A place to draw a component, on a tree that nothing shows. */
declare function surface(): Promise<Element>;
/** Tells the harness that a source did not load. */
declare function fail(keys: readonly string[], error: unknown): void;
/** Tells the harness that every source was asked for. */
declare function finish(): void;
interface ImportMeta {
  readonly hot?: { accept(): void };
}
`;

/** The module that loads every source on its own, so one that fails costs no other. */
function entryText({ files, isDrawn }: { files: readonly Source[]; isDrawn: boolean }) {
  const loads = files.map(({ file, kind, keys }) => {
    const names = JSON.stringify(keys);
    const isShown = isDrawn && COMPONENTS.has(kind);
    const then = isShown ? ".then(draw)" : "";
    return `await import("./${file}")${then}.catch((error: unknown) => globalThis.fail(${names}, error));`;
  });
  return [
    'import { type Component, flushSync, mount } from "svelte";',
    "async function draw({ default: component }: { default: Component }) {",
    "  mount(component, { target: await globalThis.surface() });",
    "  flushSync();",
    "}",
    ...loads,
    "globalThis.finish();",
    ""
  ].join("\n");
}

/**
 * A project in a temporary folder that holds every source.
 *
 * @param options - The sources, and whether the components are drawn, or only imported.
 * @returns Its folder; `edit` writes the second version of a source, `remove` deletes the folder.
 */
export function writeProject({ files, isDrawn = true }: { files: readonly Source[]; isDrawn?: boolean }) {
  const root = mkdtempSync(path.join(tmpdir(), "javascript-support-"));
  // The project's Svelte is the framework's own, as in a linked checkout
  symlinkSync(path.join(FRAMEWORK_ROOT, "node_modules"), path.join(root, "node_modules"), "junction");
  mkdirSync(path.join(root, "parts"));
  const texts = {
    ...MODULE_FILES,
    "package.json": JSON.stringify({
      name: "javascript-support",
      type: "module"
    }),
    "globals.d.ts": GLOBALS,
    [ENTRY]: entryText({
      files,
      isDrawn
    })
  };
  for (const [name, text] of Object.entries(texts)) {
    writeFileSync(path.join(root, name), text);
  }

  for (const { file, text } of files) {
    writeFileSync(path.join(root, file), text(1));
  }
  return {
    root,
    edit({ file, text }: Source) {
      writeFileSync(path.join(root, file), text(2));
    },
    remove() {
      // The junction goes alone: what it points at is the framework's own
      unlinkSync(path.join(root, "node_modules"));
      rmSync(root, {
        recursive: true,
        force: true,
        // The server that was just ended may still hold the folder on Windows, which a retry outlasts
        maxRetries: REMOVE_RETRIES
      });
    }
  };
}
