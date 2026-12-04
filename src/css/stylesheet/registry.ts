// The stylesheets of the plugin: each `<style>` of a component and each `.css` file a module imports registers
// its text here when the module loads, by file, so a hot update replaces the sheet instead of adding a second.

/** A stylesheet as it was registered. */
export interface StylesheetSource {
  readonly css: string;
  readonly scope: string | undefined;
}

const sources = new Map<string, StylesheetSource>();
const listeners = new Set<() => void>();

/**
 * Registers a stylesheet; the build writes a call to this at the top of every `.css` module and component with
 * a `<style>`.
 *
 * @param options - The text and the file it came from.
 */
export function registerStylesheet({ file, css, scope }: { file: string; css: string; scope?: string | undefined }) {
  sources.set(file, {
    css,
    scope
  });
  for (const listener of listeners) {
    listener();
  }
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
