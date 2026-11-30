import { parseStylesheet } from "./parse.ts";
import type { ParsedStylesheet } from "./parse.ts";

// The stylesheets of the plugin: each `<style>` of a component and each `.css` file a module imports registers
// its text here when the module loads, by file, so a hot update replaces the sheet instead of adding a second.

const sheets = new Map<string, ParsedStylesheet>();
const listeners = new Set<() => void>();

/**
 * Registers a stylesheet; the build writes a call to this at the top of every `.css` module and component with
 * a `<style>`.
 *
 * @param options - The text and the file it came from.
 */
export function registerStylesheet({ file, css, scope }: { file: string; css: string; scope?: string | undefined }) {
  sheets.set(
    file,
    parseStylesheet({
      css,
      file,
      scope
    })
  );
  for (const listener of listeners) {
    listener();
  }
}

/**
 * The registered stylesheets, in the order they were first registered: the order of the cascade.
 *
 * @returns The stylesheets.
 */
export function stylesheets() {
  return [...sheets.values()];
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
  return [...sheets.values()].some(sheet =>
    sheet.rules.some(rule => rule.selectors.some(selector => selector.isStateful))
  );
}

/**
 * Whether any rule uses `:has()`: its answer changes when a descendant does, so a change anywhere in a tree styles
 * the whole tree again.
 *
 * @returns `true` when a stylesheet has a `:has()` rule.
 */
export function usesRelationalSelectors() {
  return [...sheets.values()].some(sheet => sheet.hasRelational);
}
