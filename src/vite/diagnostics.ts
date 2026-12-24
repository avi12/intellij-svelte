import { resolve } from "node:path";

import { compile, parse } from "svelte/compiler";
import type { PreprocessorGroup, Warning } from "svelte/compiler";

import { withInstancesAsElements } from "#src/css/stylesheet/scope-markup.js";
import { THEME_FILE } from "#src/css/stylesheet/theme-file.js";
import { PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";

import { readUsingInChecks } from "./javascript/checked-using.ts";
import { earlyDisposal, readUsing } from "./javascript/using.ts";

const PREPROCESSOR_NAME = PACKAGE_NAME;
const UNUSED_SELECTOR = "css_unused_selector";
const ACCESSIBILITY_WARNING_PREFIX = "a11y_";
const UNKNOWN_FILE = "component.svelte";
const USING = /\busing\b/u;

// The `css_unused_selector` messages of a component whose instances are written as the elements the engine's tag
// selectors name: the selectors that match nothing even then.
function unusedSelectorMessages({ source, filename }: { source: string; filename: string }) {
  const messages: string[] = [];
  try {
    compile(withInstancesAsElements(source), {
      filename,
      generate: false,
      warningFilter({ code, message }) {
        if (code === UNUSED_SELECTOR) {
          messages.push(message);
        }

        return false;
      }
    });
  } catch {
    return null;
  }

  return messages;
}

/**
 * The two halves of the editor setup for a plugin's `<style>`: Svelte's plain compiler cannot see that
 * `<Panel class="row">` is the element `.row` styles, so it warns `css_unused_selector` for every rule. The
 * preprocessor checks each component with its instances written as elements, and the `warningFilter` keeps only the
 * warning for a selector that matches nothing even so; it drops the accessibility warnings, which are about HTML.
 * One call in `svelte.config.js`:
 *
 *   const diagnostics = intellijDiagnostics();
 *   export default {
 *     preprocess: [diagnostics.preprocess],
 *     compilerOptions: { warningFilter: diagnostics.warningFilter }
 *   };
 *
 * @example
 *   export default { preprocess: [intellijDiagnostics()] };
 * @returns The preprocessor and the `warningFilter` to put in the config.
 */
export function intellijDiagnostics() {
  readUsing(import.meta.resolve("svelte/compiler"));
  readUsingInChecks();
  const unused = new Map<string, readonly string[]>();
  const preprocess = {
    name: PREPROCESSOR_NAME,
    script({ content, markup }) {
      const early = USING.test(content)
        ? earlyDisposal({
            root: parse(markup, { modern: true }),
            source: markup
          })
        : undefined;
      if (early !== undefined) {
        throw new Error(early);
      }

      return undefined;
    },
    style({ markup, filename }) {
      const name = resolve(filename ?? UNKNOWN_FILE);
      const messages = unusedSelectorMessages({
        source: markup,
        filename: name
      });
      if (messages === null) {
        unused.delete(name);
      } else {
        unused.set(name, messages);
      }

      return undefined;
    }
  } satisfies PreprocessorGroup;
  // Svelte keeps global state while it compiles, so nothing in the filter may compile.
  function warningFilter({ code, message, filename }: Warning) {
    if (code.startsWith(ACCESSIBILITY_WARNING_PREFIX)) {
      return false;
    }

    const isThemeSelector = code === UNUSED_SELECTOR && filename !== undefined && THEME_FILE.test(filename);
    if (isThemeSelector) {
      return false;
    }

    // svelte-check hands the filter a path relative to the workspace on Linux and the preprocessor an absolute one.
    const messages = filename === undefined ? undefined : unused.get(resolve(filename));
    return code !== UNUSED_SELECTOR || messages === undefined || messages.includes(message);
  }
  return {
    preprocess,
    warningFilter
  };
}
