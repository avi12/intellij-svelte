import { parseStylesheet } from "./parse.ts";

// The stylesheets of the plugin: each `<style>` of a component and each `.css` file a module imports registers
// its text here when the module loads, by file, so a hot update replaces the sheet instead of adding a second.

/** A stylesheet as it was registered. */
export interface StylesheetSource {
  readonly css: string;
  readonly scope: string | undefined;
}

const sources = new Map<string, StylesheetSource>();
// Parsed only when asked: the runtime's styles come from the engine, which reads the sources itself
const parsed = new WeakMap<StylesheetSource, ReturnType<typeof parseStylesheet>>();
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
 * The registered stylesheets, in the order they were first registered: the order of the cascade.
 *
 * @returns The stylesheets.
 */
export function stylesheets() {
  return [...sources].map(([file, source]) => {
    const found =
      parsed.get(source) ??
      parseStylesheet({
        file,
        ...source
      });
    parsed.set(source, found);
    return found;
  });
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

/**
 * Whether any rule asks about a state only the host knows (`:hover`, `:active`, `:focus`): when none does, the
 * host is not asked to report them.
 *
 * @returns `true` when a rule depends on a host state.
 */
export function usesHostStates() {
  return stylesheets().some(sheet => sheet.rules.some(rule => rule.selectors.some(selector => selector.isStateful)));
}
