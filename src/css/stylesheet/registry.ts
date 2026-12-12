// The stylesheets of the plugin: each `<style>` of a component and each `.css` file a module imports registers
// its text here when the module loads, by file, so a hot update replaces the sheet instead of adding a second.

import { unwatchFile, watchFile } from "node:fs";

import { inlineAssets, saveFonts, type StylesheetAssets } from "./assets.ts";

const ASSET_POLL_MILLISECONDS = 500;

/** A stylesheet as it was registered. */
export interface StylesheetSource {
  readonly css: string;
  readonly scope: string | undefined;
}

const sources = new Map<string, StylesheetSource>();
const listeners = new Set<() => void>();
// What stops watching the files a stylesheet's `url()` names, by stylesheet.
const watched = new Map<string, () => void>();

function watchAssets({ assets, onChange }: { assets: StylesheetAssets; onChange: () => void }) {
  const files = Object.values(assets);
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
 * @param options - The text, the file it came from, and under `dev` the files its `url()` calls name.
 */
export function registerStylesheet({
  file,
  css,
  scope,
  assets
}: {
  file: string;
  css: string;
  scope?: string | undefined;
  assets?: StylesheetAssets | undefined;
}) {
  function publish() {
    const inlined =
      assets === undefined
        ? css
        : inlineAssets({
            css,
            assets
          });
    sources.set(file, {
      css: saveFonts({
        css: inlined
      }),
      scope
    });
    for (const listener of listeners) {
      listener();
    }
  }

  watched.get(file)?.();
  watched.delete(file);

  if (assets !== undefined) {
    watched.set(
      file,
      watchAssets({
        assets,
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
  return sources;
}

/**
 * Calls `listener` whenever a stylesheet is registered or replaced.
 *
 * @param listener - What runs.
 * @returns What stops listening.
 */
export function onStylesheetsChange(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
