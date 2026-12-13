// What keeps a component on screen through an edit of a module it imports. Svelte can only replace a component by
// drawing it again, which loses its state. So a component accepts the updates of what it imports: its bindings are
// variables the new module is assigned to, and its effects run again. A rune module keeps its state the same way.

import { createHash } from "node:crypto";

import { appendCode } from "#src/dev/state/compile.js";
import { REFRESH_KEY } from "#src/vite/runtime-patch.js";

const IMPORT_STATEMENT = /^import\s+([^"';]+?)\s+from\s+(["'])([^"']+)\2;/gmu;
/** A stylesheet registers itself, and a scheme or the framework is not the server's to send. */
const NOT_REBOUND = /\.css$|^(?:svelte|intellij-svelte)(?:\/|$)|^[a-z][\w+.-]+:/iu;
/** Its default export is a component, which keeps one wrapper through its own edits. */
const SVELTE_SPECIFIER = /\.svelte$/u;
const NAMESPACE = "*";
const DEFAULT = "default";
const INCOMING = "$$incoming_";
/** The function of the component's `import.meta.hot` block that runs it again, its state kept. */
export const REDRAW = "$$redraw";
/** A top-level `$state` of a compiled rune module: Svelte tags it with the name it declares. */
const STATE_DECLARATION = /^((?:export )?(?:let|const) ([\w$]+) = )(\$\.tag(?:_proxy)?\([\s\S]*?, '\2'\));$/gmu;

interface Binding {
  /** The export it reads, or `*` for the namespace. */
  imported: string;
  local: string;
}

function bindingsOf(clause: string) {
  const named = /\{([^}]*)\}/u.exec(clause);
  const outside = clause.replace(/\{[^}]*\}/u, "").split(",");
  const bindings: Binding[] = outside.flatMap(part => {
    const [first = "", , alias] = part.trim().split(/\s+/u);
    if (first === "") {
      return [];
    }

    return first === NAMESPACE
      ? [
          {
            imported: NAMESPACE,
            local: alias ?? ""
          }
        ]
      : [
          {
            imported: DEFAULT,
            local: first
          }
        ];
  });
  for (const part of named?.[1]?.split(",") ?? []) {
    const [imported = "", , local = imported] = part.trim().split(/\s+/u);
    if (imported !== "") {
      bindings.push({
        imported,
        local
      });
    }
  }

  return bindings;
}

/** `./store.svelte` is a rune module too, which no component imports by default. */
function isRebound({ bindings, specifier }: { bindings: readonly Binding[]; specifier: string }) {
  const isComponent = SVELTE_SPECIFIER.test(specifier) && bindings.some(({ imported }) => imported === DEFAULT);
  return bindings.length > 0 && !isComponent && !NOT_REBOUND.test(specifier);
}

function importOf({ bindings, specifier }: { bindings: readonly Binding[]; specifier: string }) {
  const from = JSON.stringify(specifier);
  const statements = bindings
    .filter(({ imported }) => imported === NAMESPACE)
    .map(({ local }) => `import * as ${INCOMING}${local} from ${from};`);
  const named = bindings
    .filter(({ imported }) => imported !== NAMESPACE)
    .map(({ imported, local }) => `${imported} as ${INCOMING}${local}`);
  if (named.length > 0) {
    statements.push(`import { ${named.join(", ")} } from ${from};`);
  }

  const variables = bindings.map(({ local }) => `${local} = ${INCOMING}${local}`);
  return `${statements.join(" ")} let ${variables.join(", ")};`;
}

/**
 * Makes the imported bindings of a compiled component variables, and writes the statements that assign them the
 * values of a new version of their module.
 *
 * @param options - The compiled component, and the imports its script reads as it starts: an update of their module
 *   runs the component again.
 * @returns The code, the names now rebound, and the statements for the component's `import.meta.hot` block, which
 *   expect `$$data` to be `import.meta.hot.data`, `$$made` this version's component and `$$data.drawn` the one on
 *   screen. The code keeps its number of lines.
 * @example
 *   const { code, names, statements } = rebindImports({ code: compiled, held });
 */
export function rebindImports({ code, held }: { code: string; held: ReadonlySet<string> }) {
  const dependencies: {
    specifier: string;
    bindings: Binding[];
  }[] = [];
  const rebound = code.replaceAll(IMPORT_STATEMENT, (statement, clause: string, _quote, specifier: string) => {
    const bindings = bindingsOf(clause);
    if (
      !isRebound({
        bindings,
        specifier
      })
    ) {
      return statement;
    }

    dependencies.push({
      specifier,
      bindings
    });
    const lines = statement.split("\n").length - 1;
    return `${importOf({
      bindings,
      specifier
    })}${"\n".repeat(lines)}`;
  });
  if (dependencies.length === 0) {
    return {
      code,
      names: new Set<string>(),
      statements: []
    };
  }

  const assignments = dependencies.map(({ bindings }, index) => {
    const lines = bindings.map(({ imported, local }) =>
      imported === NAMESPACE ? `${local} = $$module;` : `${local} = $$module[${JSON.stringify(imported)}];`
    );
    return `if ($$index === ${index}) { ${lines.join(" ")} }`;
  });
  const current = dependencies.map(({ bindings }) => {
    const [first] = bindings;
    if (first?.imported === NAMESPACE) {
      return first.local;
    }

    return `{ ${bindings.map(({ imported, local }) => `${JSON.stringify(imported)}: ${local}`).join(", ")} }`;
  });
  const refresh = `globalThis[Symbol.for(${JSON.stringify(REFRESH_KEY)})]?.()`;
  // Every version registers: the one on screen may be older than the one that is current. A version that is neither
  // can never be drawn again (an update and a redraw draw the newest), so its setter goes, and the closures of all it
  // made with it: without that, each edit kept every earlier version alive.
  const statements = [
    `  const $$setters = ($$data.setters ??= new Set()), $$current = [${current.join(", ")}];`,
    `  const $$assign = ($$index, $$module) => { for (const $$set of $$setters) $$set($$index, $$module); };`,
    `  const $$isStale = $$setters.size > 0; $$current.forEach(($$module, $$index) => $$assign($$index, $$module));`,
    `  $$setters.add(Object.assign(($$index, $$module) => { ${assignments.join(" ")} }, { made: $$made })); for (const $$set of $$setters) if ($$set.made && $$set.made !== $$made && $$set.made !== $$data.drawn) $$setters.delete($$set); if ($$isStale) ${refresh};`,
    ...dependencies.map(({ specifier, bindings }, index) => {
      const isHeld = bindings.some(({ local }) => held.has(local));
      const redraw = isHeld ? `${REDRAW}(); ` : "";
      return `  import.meta.hot.accept(${JSON.stringify(specifier)}, $$module => { $$assign(${index}, $$module); ${redraw}${refresh}; });`;
    })
  ];
  return {
    code: rebound,
    names: new Set(dependencies.flatMap(({ bindings }) => bindings.map(({ local }) => local))),
    statements
  };
}

/**
 * Keeps the top-level `$state` of a rune module through its edits, as long as its declaration is the same.
 *
 * @param code - The compiled module.
 * @returns The module, which reads its state from `import.meta.hot.data`. The code keeps its number of lines.
 * @example
 *   keepModuleState(compiled);
 */
export function keepModuleState(code: string) {
  let isKeeping = false;
  const kept = code.replaceAll(STATE_DECLARATION, (_statement, declaration: string, name: string, value: string) => {
    isKeeping = true;
    const shape = createHash("sha1").update(value).digest("hex");
    return `${declaration}$$keep("${name}", "${shape}", () => ${value});`;
  });
  const keep = [
    "function $$keep(name, shape, make) {",
    "const state = import.meta.hot ? (import.meta.hot.data.state ??= {}) : {};",
    "if (state[name]?.shape !== shape) state[name] = { shape, value: make() };",
    "return state[name].value; }"
  ].join(" ");
  return isKeeping
    ? appendCode({
        code: kept,
        addition: keep
      })
    : code;
}
