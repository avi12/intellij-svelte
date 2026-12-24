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
