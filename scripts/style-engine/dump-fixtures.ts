import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import type { CascadeInput, ComputedStyle } from "#src/css/resolve/cascade.js";
import { setDarkScheme } from "#src/css/resolve/environment.js";
import type { MediaEnvironment } from "#src/css/resolve/environment.js";
import type { MediaQuery } from "#src/css/resolve/media.js";
import type { ComplexSelector, StyleElement } from "#src/css/selectors/selector.js";
import { hostStatesOf } from "#src/css/selectors/states.js";
import type { ParsedStylesheet } from "#src/css/stylesheet/parse.js";
import { registerStylesheet } from "#src/css/stylesheet/registry.js";
import { explainDeclaration, listProperties, propertyOf } from "#src/css/values/properties.js";
import type { Result } from "#src/css/values/result.js";
import { evaluateValue } from "#src/css/values/value.js";
import { OpKind } from "#src/protocol/names/ops.js";
import type { Commit } from "#src/protocol/names/ops.js";
import { createOpsHost } from "#src/renderer/ops-host.js";

// Runs the TypeScript CSS engine on the cases of the `src/css` tests and on scripted trees, and writes what it
// answers as JSON fixtures for the Rust port (`native/crates/style-engine/tests/`), which must answer the same.
// Run it with `bun run style-engine:fixtures`, which imports `record-hooks.ts` before the test loader: the hooks
// hand every call of the engine's entry points to the recorder.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = path.join(ROOT, "native/crates/style-engine/tests/fixtures");
const TESTS = [
  "src/css/css.test.ts",
  "src/css/modern.test.ts",
  "src/css/motion.test.ts",
  "src/css/resolve/container.test.ts",
  "src/css/resolve/environment.test.ts",
  "src/css/selectors/parts.test.ts"
];
const STYLE = "style";
const WARNING_PREFIX = "intellij-svelte: ";
const SURFACE = "tool";
// The sizes the scripted trees are given: a wide and a tall surface, a wide and a narrow container.
const WIDE = {
  width: 600,
  height: 400
};
const TALL = {
  width: 300,
  height: 700
};
const CONTAINER_WIDE = {
  width: 500,
  height: 100
};
const CONTAINER_NARROW = {
  width: 200,
  height: 100
};

type Loose = Record<string, unknown>;
type AnyFunction = (...values: never[]) => unknown;

interface StylesheetInput {
  readonly file: string;
  readonly css: string;
  readonly scope?: string | undefined;
}

interface MatchInput {
  readonly selector: ComplexSelector;
  readonly element: StyleElement;
  readonly anchor?: unknown;
}

interface Call {
  readonly name: string;
  readonly input: unknown;
  readonly inner: AnyFunction;
  readonly isOuter: boolean;
}

interface SheetInput {
  readonly file: string;
  readonly css: string;
  readonly scope: string | null;
}

const sheets: SheetInput[] = [];
const sheetIndex = new WeakMap<object, number>();
const selectorTexts = new WeakMap<object, string>();
const fixtures = {
  stylesheets: [] as unknown[],
  selectors: [] as unknown[],
  matches: [] as unknown[],
  media: [] as unknown[],
  cascade: [] as unknown[],
  properties: [] as unknown[],
  values: [] as unknown[],
  styler: [] as unknown[]
};
let depth = 0;

// JSON with the numbers JSON has no word for written as strings (`"Infinity"`), and functions left out.
function plain(value: unknown) {
  const parsed: unknown = JSON.parse(
    JSON.stringify(value, (_key, item: unknown) => {
      if (typeof item === "number" && !Number.isFinite(item)) {
        return String(item);
      }

      if (item instanceof Set) {
        return [...item];
      }

      if (item instanceof Map) {
        return Object.fromEntries(item);
      }

      return typeof item === "function" ? undefined : item;
    })
  );
  return parsed;
}

function isNode(value: object): value is StyleElement {
  return "attributes" in value;
}

// The element, its ancestors and every element below any of them, numbered.
function snapshotTree(element: StyleElement) {
  const ids = new Map<StyleElement, number>();
  const pending: StyleElement[] = [];
  for (let current: StyleElement | null = element; current; current = current.parentElement) {
    pending.push(current);
  }

  while (pending.length > 0) {
    const node = pending.shift();
    if (node === undefined || ids.has(node)) {
      continue;
    }

    ids.set(node, ids.size);
    pending.push(...(node.children ?? []).filter(isNode));
  }

  const nodes = [...ids.keys()].map(node => ({
    id: ids.get(node),
    name: node.name,
    attributes: plain(Object.fromEntries(node.attributes)),
    parent: node.parentElement ? (ids.get(node.parentElement) ?? null) : null,
    children: (node.children ?? []).filter(isNode).map(child => ids.get(child)),
    states: [...hostStatesOf(node)]
  }));
  return {
    nodes,
    element: ids.get(element)
  };
}

function sheetOf(sheet: object) {
  return sheetIndex.get(sheet) ?? -1;
}

function recordStylesheet({ input, result }: { input: StylesheetInput; result: ParsedStylesheet }) {
  const index = sheets.length;
  sheets.push({
    file: input.file,
    css: input.css,
    scope: input.scope ?? null
  });
  sheetIndex.set(result, index);
  return index;
}

function summary(result: ParsedStylesheet) {
  const rules = result.rules.map(rule => ({
    selectorText: rule.selectorText,
    declarations: rule.declarations,
    layer: rule.layer,
    media: rule.media.length,
    containers: rule.containers.length,
    hasScope: rule.scope !== null,
    specificities: rule.selectors.map(selector => selector.specificity),
    parts: rule.selectors.map(selector => selector.pseudoElement),
    stateful: rule.selectors.map(selector => selector.isStateful)
  }));
  return plain({
    rules,
    problems: result.problems,
    layers: result.layers,
    keyframes: [...result.keyframes],
    hasRelational: result.hasRelational
  });
}

function recordCascade({ input, inner }: { input: CascadeInput; inner: (input: CascadeInput) => ComputedStyle }) {
  const tree = snapshotTree(input.element);
  const { parent, containerSize } = input;
  const sizes = (parent?.containers ?? []).map(container => [container.id, containerSize?.(container.id) ?? null]);
  const problems: string[] = [];
  const result = inner({
    ...input,
    onProblem(message: string) {
      problems.push(message);
      input.onProblem(message);
    }
  });
  fixtures.cascade.push(
    plain({
      ...tree,
      parent:
        parent === null
          ? null
          : {
              custom: [...parent.custom],
              wire: parent.wire,
              containers: parent.containers
            },
      sheets: input.sheets.map(sheetOf),
      environment: input.environment,
      containerId: input.containerId ?? -1,
      sizes,
      expected: {
        custom: [...result.custom],
        wire: JSON.stringify(result.wire),
        containers: result.containers,
        problems
      }
    })
  );
  return result;
}

function wrapQuery({ text, query }: { text: string; query: MediaQuery }) {
  return (environment: MediaEnvironment) => {
    const isOuter = depth === 0;
    const result = query(environment);
    if (isOuter) {
      fixtures.media.push(
        plain({
          text,
          environment,
          result
        })
      );
    }

    return result;
  };
}

function handleParse({ name, input, inner, isOuter }: Call) {
  if (name === "parseStylesheet") {
    const stylesheetInput = input as StylesheetInput;
    const result = (inner as (value: StylesheetInput) => ParsedStylesheet)(stylesheetInput);
    const index = recordStylesheet({
      input: stylesheetInput,
      result
    });
    if (isOuter) {
      fixtures.stylesheets.push({
        sheet: index,
        expected: summary(result)
      });
    }

    return result;
  }

  if (name === "parseMediaQuery") {
    const text = String(input);
    const result = (inner as (value: string) => Result<MediaQuery>)(text);
    if (!isOuter) {
      return result;
    }

    fixtures.media.push({
      text,
      error: result.error ?? null
    });
    return result.error === undefined
      ? {
          ...result,
          value: wrapQuery({
            text,
            query: result.value
          })
        }
      : result;
  }

  return undefined;
}

function handleSelector({ name, input, inner, isOuter }: Call) {
  if (name === "parseSelector") {
    const text = String(input);
    const result = (inner as (value: string) => Result<ComplexSelector>)(text);
    if (result.value) {
      selectorTexts.set(result.value, text);
    }

    if (isOuter) {
      fixtures.selectors.push({
        text,
        error: result.error ?? null,
        specificity: result.value?.specificity ?? null
      });
    }

    return result;
  }

  const matchInput = input as MatchInput;
  const result = (inner as (value: MatchInput) => boolean)(matchInput);
  const text = selectorTexts.get(matchInput.selector);
  if (isOuter && text !== undefined && matchInput.anchor === undefined) {
    fixtures.matches.push(
      plain({
        selector: text,
        ...snapshotTree(matchInput.element),
        expected: result
      })
    );
  }

  return result;
}

function handle(call: Call) {
  if (call.name === "computeStyle") {
    const cascadeInput = call.input as CascadeInput;
    const inner = call.inner as (input: CascadeInput) => ComputedStyle;
    return call.isOuter
      ? recordCascade({
          input: cascadeInput,
          inner
        })
      : inner(cascadeInput);
  }

  return handleParse(call) ?? handleSelector(call);
}

Object.assign(globalThis, {
  styleEngineRecorder: {
    call(name: string, input: unknown, inner: AnyFunction) {
      const isOuter = depth === 0;
      depth += 1;
      try {
        return handle({
          name,
          input,
          inner,
          isOuter
        });
      } finally {
        depth -= 1;
      }
    }
  }
});

const SAMPLE_VALUES = [
  "0",
  "1px",
  "12px",
  "-4px",
  "1.5px",
  "50%",
  "100%",
  "auto",
  "none",
  "red",
  "#fff",
  "#ff000080",
  "#abcd",
  "rgb(1, 2, 3)",
  "rgba(1,2,3,0.5)",
  "rgb(300 20 10 / 50%)",
  "transparent",
  "currentColor",
  "bold",
  "600",
  "350",
  "normal",
  "italic",
  "inherit",
  "row",
  "column",
  "flex",
  "grid",
  "block",
  "inline",
  "center",
  "flex-start",
  "flex-end",
  "space-between",
  "start",
  "end",
  "stretch",
  "1px solid red",
  "2px dashed #000",
  "solid 3px blue",
  "1px 2px",
  "1px 2px 3px",
  "1px 2px 3px 4px",
  "1px 2px 3px 4px 5px",
  "1fr 2fr",
  "repeat(3, 1fr)",
  "100px 1fr auto",
  "pointer",
  "text",
  "underline",
  "thin",
  "size",
  "inline-size",
  "card",
  "card sidebar",
  "a b c d e",
  "16 / 9",
  "16/9",
  "1.5",
  "2",
  "0.2s",
  "200ms ease-in",
  "color 0.2s, width 1s linear",
  "all 0.3s",
  "opacity 1s",
  "spin 1s infinite",
  "fade 2s ease-out 1s 3 alternate both",
  "cubic-bezier(0.1, 0.2, 0.3, 1)",
  "steps(4)",
  "infinite",
  "reverse",
  "forwards",
  '"Fira Code", monospace',
  "light-dark(#fff, #000)",
  "calc(10px + 2px)",
  "calc(100% - 10px)",
  "min(10px, 20px)",
  "max(1px, 2px)",
  "clamp(1px, 5px, 3px)",
  "color-mix(in srgb, red 50%, blue)",
  "1em",
  "2rem",
  "",
  "garbage",
  "12",
  "-1",
  "1px auto"
];

function sweepProperties() {
  for (const { name } of listProperties()) {
    for (const value of SAMPLE_VALUES) {
      const translation = propertyOf(name)?.translate(value);
      fixtures.properties.push({
        property: name,
        value,
        wire: translation?.value === undefined ? null : JSON.stringify(translation.value),
        error: translation?.error ?? null,
        explained:
          explainDeclaration({
            property: name,
            value
          }) ?? null
      });
    }
  }

  for (const value of SAMPLE_VALUES) {
    for (const isDark of [false, true]) {
      fixtures.values.push({
        value,
        isDark,
        expected: evaluateValue({
          value,
          isDark
        })
      });
    }
  }
}

// A scripted tree in a surface: each step is applied to the TypeScript ops host and written down as the engine's
// input, and each flush records what the host was sent.
interface Driver {
  sheet(options: { file: string; css: string; scope?: string }): void;
  dark(isDark: boolean): void;
  create(tag: string): Element;
  set(options: { element: Element; name: string; value: unknown }): void;
  unset(options: { element: Element; name: string }): void;
  insert(options: { parent: Element | null; child: Element }): void;
  remove(child: Element): void;
  resize(options: { element: Element; width: number; height: number }): void;
  states(options: { element: Element; states: readonly string[] }): void;
  flush(): void;
}

type Host = ReturnType<typeof createOpsHost>;
type Element = ReturnType<Host["renderer"]["createElement"]>;
type Fragment = ReturnType<Host["renderer"]["createFragment"]>;
type Parent = Element | Fragment;

const usedFiles = new Set<string>();

function elementIds(parent: Parent) {
  return parent.children.filter(child => child.type === "element").map(child => (child as Element).native);
}

function childrenOp({ parent, fragment }: { parent: Parent; fragment: Fragment }) {
  const isSurface = parent === fragment;
  return isSurface
    ? {
        op: "surface",
        surface: SURFACE,
        children: elementIds(fragment)
      }
    : {
        op: "children",
        id: (parent as Element).native,
        children: elementIds(parent)
      };
}

// The ids of a subtree, each after its descendants: the order the ops host disposes them in.
function disposedIds(node: Element) {
  const ids: number[] = [];
  const pending: {
    element: Element;
    isExpanded: boolean;
  }[] = [
    {
      element: node,
      isExpanded: false
    }
  ];
  for (let current = pending.pop(); current; current = pending.pop()) {
    if (current.isExpanded) {
      ids.push(current.element.native);
      continue;
    }

    pending.push({
      element: current.element,
      isExpanded: true
    });
    const children = current.element.children.filter(child => child.type === "element") as Element[];
    pending.push(
      ...children.toReversed().map(element => ({
        element,
        isExpanded: false
      }))
    );
  }

  return ids;
}

function listenedIds({ ops, event }: { ops: readonly Commit["ops"][number][]; event: string }) {
  return ops.flatMap(operation => {
    const isListen = operation.op === OpKind.LISTEN && operation.event === event;
    return isListen ? [operation.id] : [];
  });
}

function expectedOf({ commits, warnings }: { commits: readonly Commit[]; warnings: readonly string[] }) {
  const ops = commits.flatMap(commit => commit.ops);
  return {
    styles: ops.flatMap(operation => {
      const isStyle = "name" in operation && operation.name === STYLE;
      if (!isStyle) {
        return [];
      }

      const isSet = operation.op === OpKind.SET && "value" in operation;
      return [[operation.id, isSet ? JSON.stringify(operation.value) : null]];
    }),
    statesWanted: listenedIds({
      ops,
      event: "state"
    }),
    sizesWanted: listenedIds({
      ops,
      event: "resize"
    }),
    problems: warnings.map(warning => warning.replace(WARNING_PREFIX, ""))
  };
}

function scenario({ name, run }: { name: string; run: (driver: Driver) => void }) {
  for (const file of usedFiles) {
    registerStylesheet({
      file,
      css: ""
    });
  }

  setDarkScheme(false);
  const commits: Commit[] = [];
  const queue: (() => void)[] = [];
  const host = createOpsHost({
    send: commit => commits.push(commit),
    schedule: flush => queue.push(flush)
  });
  const { renderer } = host;
  const fragment = renderer.createFragment();
  host.bindSurface({
    fragment,
    surface: SURFACE
  });
  const steps: Loose[] = [...usedFiles].map(file => ({
    kind: "stylesheet",
    file,
    css: "",
    scope: null
  }));
  let ops: Loose[] = [];
  function takeOps() {
    if (ops.length > 0) {
      steps.push({
        kind: "ops",
        ops
      });
      ops = [];
    }
  }

  const driver: Driver = {
    sheet({ file, css, scope }) {
      takeOps();
      usedFiles.add(file);
      registerStylesheet({
        file,
        css,
        scope
      });
      steps.push({
        kind: "stylesheet",
        file,
        css,
        scope: scope ?? null
      });
    },
    dark(isDark) {
      takeOps();
      setDarkScheme(isDark);
      steps.push({
        kind: "dark",
        isDark
      });
    },
    create(tag) {
      const element = renderer.createElement(tag);
      ops.push({
        op: "create",
        id: element.native,
        tag
      });
      return element;
    },
    set({ element, name: attribute, value }) {
      renderer.setAttribute(element, attribute, value as never);
      ops.push({
        op: "set",
        id: element.native,
        name: attribute,
        value
      });
    },
    unset({ element, name: attribute }) {
      renderer.removeAttribute(element, attribute);
      ops.push({
        op: "unset",
        id: element.native,
        name: attribute
      });
    },
    insert({ parent, child }) {
      const target = parent ?? fragment;
      renderer.insert(target, child, null);
      ops.push(
        childrenOp({
          parent: target,
          fragment
        })
      );
    },
    remove(child) {
      const parent = child.parent as Parent;
      const disposed = disposedIds(child);
      renderer.remove(child);
      ops.push(
        childrenOp({
          parent,
          fragment
        }),
        ...disposed.map(id => ({
          op: "dispose",
          id
        }))
      );
    },
    resize({ element, width, height }) {
      takeOps();
      host.dispatch({
        id: element.native,
        name: "resize",
        payload: {
          width,
          height
        }
      });
      steps.push({
        kind: "resize",
        id: element.native,
        width,
        height
      });
    },
    states({ element, states }) {
      takeOps();
      host.dispatch({
        id: element.native,
        name: "state",
        payload: {
          states
        }
      });
      steps.push({
        kind: "states",
        id: element.native,
        states
      });
    },
    flush() {
      takeOps();
      const before = commits.length;
      const warnings: string[] = [];
      const { warn } = console;
      console.warn = (message: string) => warnings.push(message);
      try {
        while (queue.length > 0) {
          queue.shift()?.();
        }
      } finally {
        console.warn = warn;
      }

      steps.push({
        kind: "flush",
        expected: expectedOf({
          commits: commits.slice(before),
          warnings
        })
      });
    }
  };
  run(driver);
  fixtures.styler.push({
    name,
    steps
  });
}

function scenarios() {
  scenario({
    name: "classes, ids and attributes restyle an element and its subtree",
    run(driver) {
      driver.sheet({
        file: "basic.css",
        css: ".a { color: red; padding: 4px } panel > label { font-size: 12px } #main { gap: 2px } .b label { color: blue }"
      });
      const panel = driver.create("panel");
      driver.set({
        element: panel,
        name: "class",
        value: "a"
      });
      const label = driver.create("label");
      driver.insert({
        parent: panel,
        child: label
      });
      driver.insert({
        parent: null,
        child: panel
      });
      driver.flush();
      driver.set({
        element: panel,
        name: "class",
        value: "b"
      });
      driver.flush();
      driver.set({
        element: panel,
        name: "id",
        value: "main"
      });
      driver.flush();
      driver.unset({
        element: panel,
        name: "class"
      });
      driver.set({
        element: label,
        name: "style",
        value: "color: green; top: 3px"
      });
      driver.flush();
      driver.flush();
    }
  });
  scenario({
    name: "custom properties and inheritance follow the parent",
    run(driver) {
      driver.sheet({
        file: "vars.css",
        css: ":root { --accent: #ff0000; color: #00ff00 } .inner { background-color: var(--accent); border-color: var(--missing) } .x { --accent: blue }"
      });
      const outer = driver.create("panel");
      const inner = driver.create("button");
      driver.set({
        element: inner,
        name: "class",
        value: "inner"
      });
      driver.insert({
        parent: outer,
        child: inner
      });
      driver.insert({
        parent: null,
        child: outer
      });
      driver.flush();
      driver.set({
        element: outer,
        name: "class",
        value: "x"
      });
      driver.flush();
    }
  });
  scenario({
    name: "the theme switches light-dark() and prefers-color-scheme",
    run(driver) {
      driver.sheet({
        file: "theme.css",
        css: "label { color: light-dark(#111111, #eeeeee) } @media (prefers-color-scheme: dark) { label { font-weight: bold } }"
      });
      const label = driver.create("label");
      driver.insert({
        parent: null,
        child: label
      });
      driver.flush();
      driver.dark(true);
      driver.flush();
      driver.dark(true);
      driver.flush();
      driver.dark(false);
      driver.flush();
    }
  });
  scenario({
    name: "host states drive :hover and :focus",
    run(driver) {
      driver.sheet({
        file: "hover.css",
        css: "button:hover { color: red } button:focus:not(:active) { background-color: blue } panel button { padding: 1px }"
      });
      const panel = driver.create("panel");
      const button = driver.create("button");
      driver.insert({
        parent: panel,
        child: button
      });
      driver.insert({
        parent: null,
        child: panel
      });
      driver.flush();
      driver.states({
        element: button,
        states: ["hover"]
      });
      driver.flush();
      driver.states({
        element: button,
        states: ["focus"]
      });
      driver.flush();
      driver.states({
        element: button,
        states: ["focus", "active"]
      });
      driver.flush();
      driver.states({
        element: button,
        states: []
      });
      driver.flush();
    }
  });
  scenario({
    name: "the surface's size decides @media (width)",
    run(driver) {
      driver.sheet({
        file: "media.css",
        css: "panel { padding: 1px } @media (min-width: 500px) { panel { padding: 8px } label { color: red } } @media (orientation: portrait) { label { font-size: 20px } }"
      });
      const panel = driver.create("panel");
      const label = driver.create("label");
      driver.insert({
        parent: panel,
        child: label
      });
      driver.insert({
        parent: null,
        child: panel
      });
      driver.flush();
      driver.resize({
        element: panel,
        ...WIDE
      });
      driver.flush();
      driver.resize({
        element: panel,
        ...WIDE
      });
      driver.flush();
      driver.resize({
        element: panel,
        ...TALL
      });
      driver.flush();
    }
  });
  scenario({
    name: "a container's size decides its descendants' @container rules",
    run(driver) {
      driver.sheet({
        file: "container.css",
        css: ".box { container-type: inline-size; container-name: card; gap: 1px } .item { padding: 1px } @container card (width >= 400px) { .item { padding: 9px } } @container (height > 10px) { .item { color: red } }"
      });
      const box = driver.create("panel");
      driver.set({
        element: box,
        name: "class",
        value: "box"
      });
      const item = driver.create("label");
      driver.set({
        element: item,
        name: "class",
        value: "item"
      });
      driver.insert({
        parent: box,
        child: item
      });
      const root = driver.create("panel");
      driver.insert({
        parent: root,
        child: box
      });
      driver.insert({
        parent: null,
        child: root
      });
      driver.flush();
      driver.resize({
        element: box,
        ...CONTAINER_WIDE
      });
      driver.flush();
      driver.resize({
        element: box,
        ...CONTAINER_NARROW
      });
      driver.flush();
    }
  });
  scenario({
    name: ":has() restyles the whole tree when a descendant changes",
    run(driver) {
      driver.sheet({
        file: "has.css",
        css: ".p:has(> .c) { color: red } .p:has(.d) { padding: 3px } .c { color: blue }"
      });
      const root = driver.create("panel");
      driver.set({
        element: root,
        name: "class",
        value: "p"
      });
      const middle = driver.create("panel");
      driver.insert({
        parent: root,
        child: middle
      });
      driver.insert({
        parent: null,
        child: root
      });
      driver.flush();
      const child = driver.create("label");
      driver.set({
        element: child,
        name: "class",
        value: "d"
      });
      driver.insert({
        parent: middle,
        child
      });
      driver.flush();
      driver.set({
        element: middle,
        name: "class",
        value: "c"
      });
      driver.flush();
      driver.remove(child);
      driver.flush();
    }
  });
  scenario({
    name: "tabs, checked and disabled states come from attributes",
    run(driver) {
      driver.sheet({
        file: "tabs.css",
        css: "tab[aria-selected=true] { color: red } tab:checked { font-weight: bold } :disabled { color: gray } check-box:checked { color: green } [data-x^=ab] { padding: 2px } [title~=a] { gap: 1px }"
      });
      const tabs = driver.create("tabs");
      const first = driver.create("tab");
      const second = driver.create("tab");
      driver.insert({
        parent: tabs,
        child: first
      });
      driver.insert({
        parent: tabs,
        child: second
      });
      const box = driver.create("check-box");
      driver.set({
        element: box,
        name: "isSelected",
        value: true
      });
      driver.set({
        element: box,
        name: "data-x",
        value: "abc"
      });
      driver.set({
        element: box,
        name: "title",
        value: "a s b"
      });
      driver.insert({
        parent: tabs,
        child: box
      });
      driver.set({
        element: tabs,
        name: "selectedIndex",
        value: 1
      });
      driver.insert({
        parent: null,
        child: tabs
      });
      driver.flush();
      driver.set({
        element: tabs,
        name: "selectedIndex",
        value: 0
      });
      driver.set({
        element: box,
        name: "isEnabled",
        value: false
      });
      driver.flush();
    }
  });
  scenario({
    name: "keyframes, aspect-ratio, parts and problems",
    run(driver) {
      driver.sheet({
        file: "motion.css",
        css: "@keyframes pulse { from { width: 10px; color: red } 50% { opacity: 1 } to { width: 20px; color: blue } } .m { animation: pulse 1s infinite; aspect-ratio: 2; width: 100px } .n { animation-name: nothing } text-field::placeholder { color: gray; padding: 2px } label::placeholder { color: red } .r { aspect-ratio: 16 / 9 } .q { transition: color 0.2s, width 1s linear } @layer base { label { color: red !important; padding: 1px } } label { color: blue } @supports (x: y) { a { b: c } }"
      });
      const root = driver.create("panel");
      const moving = driver.create("panel");
      driver.set({
        element: moving,
        name: "class",
        value: "m q"
      });
      const none = driver.create("label");
      driver.set({
        element: none,
        name: "class",
        value: "n r"
      });
      const field = driver.create("text-field");
      const label = driver.create("label");
      driver.insert({
        parent: root,
        child: moving
      });
      driver.insert({
        parent: root,
        child: none
      });
      driver.insert({
        parent: root,
        child: field
      });
      driver.insert({
        parent: root,
        child: label
      });
      driver.insert({
        parent: null,
        child: root
      });
      driver.flush();
    }
  });
  scenario({
    name: "a component's scoped sheet and a hot update of a sheet",
    run(driver) {
      driver.sheet({
        file: "App.svelte",
        css: ".a { color: red } :global(.g) .b { padding: 1px } @scope (.card) to (.limit) { label { color: blue } }",
        scope: "svelte-abc"
      });
      const root = driver.create("panel");
      driver.set({
        element: root,
        name: "class",
        value: "a svelte-abc card g"
      });
      const limit = driver.create("panel");
      driver.set({
        element: limit,
        name: "class",
        value: "limit b svelte-abc"
      });
      const inside = driver.create("label");
      const outside = driver.create("label");
      driver.insert({
        parent: limit,
        child: outside
      });
      driver.insert({
        parent: root,
        child: inside
      });
      driver.insert({
        parent: root,
        child: limit
      });
      driver.insert({
        parent: null,
        child: root
      });
      driver.flush();
      driver.sheet({
        file: "App.svelte",
        css: ".a { color: green }",
        scope: "svelte-abc"
      });
      driver.flush();
    }
  });
  scenario({
    name: "an element out of the surface waits, and a removed one is forgotten",
    run(driver) {
      driver.sheet({
        file: "later.css",
        css: "label { color: red } panel { padding: 1px }"
      });
      const root = driver.create("panel");
      const label = driver.create("label");
      driver.insert({
        parent: root,
        child: label
      });
      driver.flush();
      driver.insert({
        parent: null,
        child: root
      });
      driver.flush();
      driver.remove(label);
      const again = driver.create("label");
      driver.insert({
        parent: root,
        child: again
      });
      driver.flush();
      driver.remove(root);
      driver.flush();
    }
  });
}

const { warn } = console;
console.warn = () => undefined;
scenarios();
console.warn = warn;
sweepProperties();
for (const test of TESTS) {
  await import(pathToFileURL(path.join(ROOT, test)).href);
}

let isWritten = false;
process.on("beforeExit", () => {
  if (isWritten) {
    return;
  }

  isWritten = true;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(path.join(OUT, "sheets.json"), `${JSON.stringify(sheets)}\n`);
  for (const [name, cases] of Object.entries(fixtures)) {
    writeFileSync(path.join(OUT, `${name}.json`), `${JSON.stringify(cases)}\n`);
  }

  console.log(
    Object.entries(fixtures)
      .map(([name, cases]) => `${name}: ${cases.length}`)
      .join(", ")
  );
});
