// What a component compiled for development registers, so its state can be kept: each top-level `$state` and each
// `$bindable` prop, by its declaration's name. The code keeps its number of lines.

import { STATE_KEY } from "#src/vite/runtime-patch.js";

const PUSH_STATEMENT = /^\t\$\.push\(\$\$props, .*\);$/mu;
const DECLARATION = /^\t(?:let|const) ([\w$]+) = \$\.tag(?:_proxy)?\(([\s\S]*?), '\1'\);$/gmu;
/** What `$state` compiles to. `$derived` is not here: it is computed again. */
const SIGNAL = "$.state(";
const PROXY = "$.proxy(";
const PROP = /\b([\w$]+) = \$\.prop\(\$\$props, '([^']+)', (\d+)/gu;
/** Svelte's `PROPS_IS_UPDATED | PROPS_IS_BINDABLE`: a bindable prop the component assigns. */
const ASSIGNED_BINDABLE = [4, 8] as const;
/** Where the script has run and nothing is drawn yet. */
const SCRIPT_END = /^\tvar \$\$exports = /mu;

function watchDeclaration(...[statement = "", name = "", value = ""]: string[]) {
  if (value.startsWith(SIGNAL)) {
    const isDeep = value.startsWith(`${SIGNAL}${PROXY}`);
    return `${statement} $$kept.cell({ name: "${name}", read: () => $.get(${name}), write: next => $.set(${name}, next, ${isDeep}) });`;
  }

  // A proxy never reassigned has no setter: it is filled in place
  return value.startsWith(PROXY) ? `${statement} $$kept.cell({ name: "${name}", read: () => ${name} });` : statement;
}

function isAssignedBindable(flags: number) {
  return ASSIGNED_BINDABLE.every(flag => Math.floor(flags / flag) % 2 === 1);
}

// What runs once the script has: each bindable prop is registered, then the kept values go in.
function scriptEnd(code: string) {
  const props = [...code.matchAll(PROP)]
    .filter(([, , , flags]) => isAssignedBindable(Number(flags)))
    .map(([, local, name]) => `$$kept.prop({ name: ${JSON.stringify(name)}, props: $$props, accessor: ${local} });`);
  return [...props, "$$kept.restore();"].join(" ");
}

/**
 * Appends a line ahead of the source map comment, which counts only at the end.
 *
 * @param options - The module and what to add to it.
 * @returns The module with the line.
 * @example
 *   appendCode({ code, addition: "function f() {}" });
 */
export function appendCode({ code, addition }: { code: string; addition: string }) {
  const mapAt = code.lastIndexOf("\n//# sourceMappingURL=");
  const end = mapAt === -1 ? code.length : mapAt;
  return `${code.slice(0, end)}\n${addition}${code.slice(end)}`;
}

/**
 * Registers a compiled component's state with the development run.
 *
 * @param options - The compiled component and its file.
 * @returns The component; one that never opens a context is returned as it is.
 * @example
 *   keepComponentState({ code: compiled, file: "C:/todo/Panel.svelte" });
 */
export function keepComponentState({ code, file }: { code: string; file: string }) {
  if (!PUSH_STATEMENT.test(code)) {
    return code;
  }

  const end = scriptEnd(code);
  const watched = code
    .replaceAll(DECLARATION, watchDeclaration)
    .replace(PUSH_STATEMENT, push => `${push} const $$kept = $$instance($$anchor);`)
    .replace(SCRIPT_END, exports => `\t${end} ${exports.trimStart()}`);
  const helper = [
    "function $$instance(anchor) {",
    `return globalThis[Symbol.for(${JSON.stringify(STATE_KEY)})]?.instance({ file: ${JSON.stringify(file)}, anchor })`,
    "?? { cell() {}, prop() {}, restore() {} }; }"
  ].join(" ");
  return appendCode({
    code: watched,
    addition: helper
  });
}
