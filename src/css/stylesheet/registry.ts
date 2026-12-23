// The stylesheets of the plugin: each `<style>` of a component and each `.css` file a module imports registers
// its text here when the module loads, by file, so a hot update replaces the sheet instead of adding a second.

import { unwatchFile, watchFile } from "node:fs";

import { runtimeAddon } from "#src/native-addon/index.js";

import { inlineAssets, saveFonts, type StylesheetAssets } from "./assets.ts";
import { importedStylesheet, type StylesheetImport } from "./imports.ts";

const ASSET_POLL_MILLISECONDS = 500;

/** A stylesheet as it was registered. */
export interface StylesheetSource {
  readonly css: string;
  readonly scope: string | undefined;
}

/** The registry's state, one per process. */
interface Registry {
  readonly sources: Map<string, StylesheetSource>;
  readonly listeners: Set<() => void>;
  /** What stops watching the files a stylesheet's `url()` names, by stylesheet. */
  readonly watched: Map<string, () => void>;
}

declare global {
  /** The stylesheet registry: kept on the process, not the module, as a dev run that moves to another copy of the
   * framework (a linked checkout) loads this module again, and the plugin's sheets must reach the copy that draws. */
  var intellijSvelteStylesheets: Registry | undefined;
}

/** The process's registry, made on first use. */
function registry() {
  globalThis.intellijSvelteStylesheets ??= {
    sources: new Map(),
    listeners: new Set(),
    watched: new Map()
  };
  return globalThis.intellijSvelteStylesheets;
}

/** An `@import` under `dev`, read from its file again whenever that changes. */
export interface WatchedImport extends StylesheetImport {
  /** The stylesheet with the `@import`. */
  readonly importer: string;
  readonly root: string;
}

function watchFiles({ files, onChange }: { files: readonly string[]; onChange: () => void }) {
  for (const file of files) {
    watchFile(
      file,
      {
        interval: ASSET_POLL_MILLISECONDS,
        persistent: false
      },
      onChange
    );
  }

  return () => {
    for (const file of files) {
      unwatchFile(file, onChange);
    }
  };
}

/**
 * Registers a stylesheet; the build writes a call to this at the top of every `.css` module and component with
 * a `<style>`.
 *
 * @param options - The text, the file it came from, and under `dev` the files its `url()` calls name, or the `@import`
 *   it stands for.
 */
export function registerStylesheet({
  file,
  css,
  scope,
  assets,
  imported
}: {
  file: string;
  css: string;
  scope?: string | undefined;
  assets?: StylesheetAssets | undefined;
  imported?: WatchedImport | undefined;
}) {
  function importedText() {
    return (
      imported &&
      importedStylesheet({
        ...imported,
        addon: runtimeAddon(),
        imported
      })
    );
  }

  function publish() {
    const inlined =
      assets === undefined
        ? (importedText()?.css ?? css)
        : inlineAssets({
            css,
            assets
          });
    registry().sources.set(file, {
      css: saveFonts({
        css: inlined
      }),
      scope
    });
    for (const listener of registry().listeners) {
      listener();
    }
  }

  registry().watched.get(file)?.();
  registry().watched.delete(file);

  const files = assets === undefined ? importedText()?.files : Object.values(assets);
  if (files) {
    registry().watched.set(
      file,
      watchFiles({
        files,
        onChange: publish
      })
    );
  }

  publish();
}

/**
 * The registered stylesheets as written, by file, in the order the files were first registered.
 *
 * @example
 *   for (const [file, { css, scope }] of stylesheetSources()) engine.setStylesheet(file, css, scope);
 */
export function stylesheetSources() {
  return registry().sources;
}

/**
 * Calls `listener` whenever a stylesheet is registered or replaced.
 *
 * @param listener - What runs.
 * @returns What stops listening.
 */
export function onStylesheetsChange(listener: () => void) {
  registry().listeners.add(listener);
  return () => registry().listeners.delete(listener);
}
