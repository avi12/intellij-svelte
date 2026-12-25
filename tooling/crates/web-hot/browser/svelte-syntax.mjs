// What Svelte's compiler needs to take `using` and `await using`, for `web-hot`'s threads that compile and for the
// production build. Svelte asks its parser, acorn, for ECMAScript 2025, which had neither, although the acorn it
// bundles reads both. Only Node builtins are imported here, as `web-hot` loads this file from a `data:` URL.
import { registerHooks } from "node:module";

/** The version of ECMAScript, as acorn counts them, that has explicit resource management. */
const RESOURCES_VERSION = 17;
/** Svelte's compiler as the one file `require` resolves to, which is what `web-hot` loads. */
const COMPILER = /\/svelte\/compiler\/index\.js$/u;
const ASKED_VERSION = /(?<=\becmaVersion:\s*)\d+/gu;
const USING_KINDS = new Set(["using", "await using"]);

/** Svelte's compiler, asking its parser for the version that has `using` wherever it asks for an older one. */
export function withResources(compiler) {
  return compiler.replace(ASKED_VERSION, asked => String(Math.max(Number(asked), RESOURCES_VERSION)));
}

/**
 * Has the Svelte compiler this thread loads from now on read `using` and `await using`. A compiler that another hook
 * already changed stays as it is.
 */
export function readLatestSyntax() {
  registerHooks({
    load(url, context, nextLoad) {
      const loaded = nextLoad(url, context);
      const isCompiler = COMPILER.test(url) && Boolean(loaded.source);
      if (!isCompiler) {
        return loaded;
      }

      const source = typeof loaded.source === "string" ? loaded.source : new TextDecoder().decode(loaded.source);
      return {
        ...loaded,
        source: withResources(source)
      };
    }
  });
}

/** Whether CSS ends inside an `@scope`. */
function isInScope(css) {
  const from = css.lastIndexOf("@scope");
  const inner = from === -1 ? "" : css.slice(from);
  return inner.split("{").length > inner.split("}").length;
}

/** What to write instead of the CSS that a `.css` file takes and Svelte's own reader of `<style>` does not. */
const REFUSED_STYLES = [
  {
    code: "css_selector_invalid",
    isAfter: isInScope,
    after: /^[>+~]/u,
    advice:
      "In a component's <style>, Svelte takes no selector that starts with a combinator directly in `@scope`: put `:global(:scope)` before it (`:global(:scope) > p`), or move the rule to a .css file the component imports"
  },
  {
    code: "css_expected_identifier",
    isAfter: css => /(?:^|[\s;{}/])--(?:\\.|[^\s:;{}/\\])*\s*:$/u.test(css),
    after: /^[^;{}]*\{/u,
    advice:
      "In a component's <style>, Svelte takes no custom property whose value is a block in braces: move the rule to a .css file the component imports"
  }
];

/**
 * Has an error of Svelte's say what to write instead, when it refuses CSS that is right. A page's own build compiles
 * with Svelte as it is, so the CSS stays refused here too. `source` is the component as the compiler was given it.
 */
export function adviseOnStyle({ error, source }) {
  const [position] = error?.position ?? [];
  if (position === undefined) {
    return error;
  }

  const refused = REFUSED_STYLES.find(
    ({ code, isAfter, after }) =>
      code === error.code && isAfter(source.slice(0, position)) && after.test(source.slice(position))
  );
  if (refused) {
    error.message = `${error.message}\n${refused.advice}`;
  }

  return error;
}

/** The declaration that opens a resource at the top of a component's script, and where it is, as Svelte counts. */
function earlyResource({ root, source }) {
  const early = root?.instance?.content.body.find(
    ({ type, kind }) => type === "VariableDeclaration" && USING_KINDS.has(kind)
  );
  if (!early) {
    return undefined;
  }

  const lines = source.slice(0, early.start).split("\n");
  return {
    kind: early.kind,
    line: lines.length,
    column: lines.at(-1).length
  };
}

/**
 * Why a component does not compile, when its script opens a resource at its top: the script is the setup of an instance,
 * so what `using` holds would be disposed before the instance is drawn. `root` is the component's syntax tree; without
 * one there is nothing to say.
 */
export function earlyDisposal(component) {
  const early = earlyResource(component);
  if (!early) {
    return undefined;
  }

  const { kind, line } = early;
  return `line ${line}: \`${kind}\` at the top of a component's <script> disposes the value as soon as the setup ends, before the component is drawn. Hold it with \`const\` and dispose it when the component goes, \`$effect(() => () => value[Symbol.dispose]())\`, or open it with \`${kind}\` in the function that uses it`;
}

/** Throws `earlyDisposal` with the place and the line it is about, as Svelte's own errors have them. */
export function refuseEarlyDisposal(component) {
  const early = earlyResource(component);
  if (!early) {
    return;
  }

  const { line, column } = early;
  const label = `${line}: `;
  throw Object.assign(new Error(earlyDisposal(component)), {
    start: {
      line,
      column
    },
    frame: `${label}${component.source.split("\n")[line - 1]}\n${" ".repeat(label.length + column)}^`
  });
}
