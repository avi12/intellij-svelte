import { parseContainerQuery, parseMediaQuery } from "#src/css/resolve/media.js";
import type { ContainerQuery, MediaQuery } from "#src/css/resolve/media.js";
import { parseSelectorList, splitList } from "#src/css/selectors/selector.js";
import type { ComplexSelector } from "#src/css/selectors/selector.js";
import { succeed } from "#src/css/values/result.js";

import { scopeSelectorList } from "./scope.ts";

const COMMENT = /\/\*[\s\S]*?\*\//gu;
const MEDIA_RULE = "@media";
const KEYFRAMES_RULE = "@keyframes";
const FULL_PERCENT = 100;
const KEYFRAME_NAMES: Readonly<Record<string, number>> = {
  from: 0,
  to: 100
};
const LAYER_RULE = "@layer";
const CONTAINER_RULE = "@container";
const SCOPE_RULE = "@scope";
const SCOPE_PSEUDO = ":scope";
const NESTING_SELECTOR = "&";

/** One `property: value`; the property is lower case, a custom property keeps its `--name`. */
export interface Declaration {
  readonly property: string;
  readonly value: string;
  readonly isImportant: boolean;
}

/** A rule with what must hold for it to apply: its selectors, and every `@media` it sits in. */
export interface Rule {
  readonly selectorText: string;
  readonly selectors: readonly ComplexSelector[];
  readonly declarations: readonly Declaration[];
  readonly media: readonly MediaQuery[];

  /** Every `@container` it sits in: each asks the nearest container above the element. */
  readonly containers: readonly ContainerQuery[];

  /** The `@scope` limits it sits under, `null` for none (a root alone is written into the selectors). */
  readonly scope: ScopeBounds | null;

  /** The `@layer` the rule sits in, `null` for none: an unlayered rule wins over a layered one. */
  readonly layer: string | null;
}

/** An `@scope (root) to (limit)`: what a rule styles is under a root and not at or under a limit inside it. */
export interface ScopeBounds {
  readonly roots: readonly ComplexSelector[];
  readonly limits: readonly ComplexSelector[];
}

/** One step of a `@keyframes` rule: how far through the animation it is (0 to 100) and what it sets. */
export interface Keyframe {
  readonly offset: number;
  readonly declarations: readonly Declaration[];
}

/** A stylesheet read: the rules that can apply, and what was skipped with the reason, each naming the rule. */
export interface ParsedStylesheet {
  readonly file: string;
  readonly rules: readonly Rule[];
  readonly problems: readonly string[];

  /** The `@layer` names in the order they were first written: the later a layer, the stronger. */
  readonly layers: readonly string[];

  /** The `@keyframes` rules by name; the host moves what they say, and any element's `animation` may name one. */
  readonly keyframes: ReadonlyMap<string, readonly Keyframe[]>;

  /** Whether a rule uses `:has()`, whose answer changes when a descendant does. */
  readonly hasRelational: boolean;
}

interface Context {
  readonly text: string;
  readonly file: string;
  readonly scope: string | undefined;
  readonly rules: Rule[];
  readonly problems: string[];
  readonly layers: string[];
  readonly keyframes: Map<string, Keyframe[]>;
}

interface Place {
  readonly media: readonly MediaQuery[];
  readonly containers: readonly ContainerQuery[];
  readonly layer: string | null;

  /** The enclosing `@scope`: the root as the selectors write it (scoped to the component), and the limits. */
  readonly scope: {
    readonly root: string;
    readonly bounds: ScopeBounds | null;
  } | null;
}

interface Nested {
  readonly prelude: string;
  readonly body: string;
}

// The index of the `}` that closes the block opened just before `start`.
function blockEnd({ text, start }: { text: string; start: number }) {
  let depth = 1;
  for (let index = start; index < text.length; index += 1) {
    depth += text[index] === "{" ? 1 : 0;
    depth -= text[index] === "}" ? 1 : 0;

    if (depth === 0) {
      return index;
    }
  }

  return text.length;
}

/**
 * Reads the declarations of a block's body.
 *
 * @param body - `color: red; --gap: 8px`, or the `style` attribute's text.
 * @returns The declarations, in order.
 */
export function parseDeclarations(body: string) {
  const declarations: Declaration[] = [];
  for (const part of body.split(";")) {
    const colon = part.indexOf(":");
    if (colon < 0) {
      continue;
    }

    const property = part.slice(0, colon).trim();
    const rawValue = part.slice(colon + 1).trim();
    const isImportant = /!\s*important$/iu.test(rawValue);
    const value = rawValue.replace(/\s*!\s*important$/iu, "").trim();
    if (property && value) {
      declarations.push({
        property: property.startsWith("--") ? property : property.toLowerCase(),
        value,
        isImportant
      });
    }
  }

  return declarations;
}

// A rule's body is declarations and nested rules mixed: the text of the declarations, and each nested block.
function splitBody(body: string) {
  const nested: Nested[] = [];
  let declarations = "";
  let start = 0;
  for (let index = 0; index < body.length; index += 1) {
    if (body[index] === ";") {
      declarations += body.slice(start, index + 1);
      start = index + 1;
    } else if (body[index] === "{") {
      const close = blockEnd({
        text: body,
        start: index + 1
      });
      nested.push({
        prelude: body.slice(start, index).trim(),
        body: body.slice(index + 1, close)
      });
      index = close;
      start = close + 1;
    }
  }

  return {
    declarations: declarations + body.slice(start),
    nested
  };
}

// A nested selector against its parents: `&` is the parent, no `&` is a descendant (`> .x` a child).
function resolveNested({ parents, prelude }: { parents: readonly string[]; prelude: string }) {
  const own = splitList(prelude);
  if (parents.length === 0) {
    return own;
  }

  return parents.flatMap(parent =>
    own.map(selector => (selector.includes("&") ? selector.replaceAll("&", parent) : `${parent} ${selector}`))
  );
}

function pushRule({
  context,
  selectors,
  declarations,
  place
}: {
  context: Context;
  selectors: readonly string[];
  declarations: readonly Declaration[];
  place: Place;
}) {
  const { file, rules, problems, scope } = context;
  const selectorText = selectors.join(", ");
  const parsed = parseSelectorList(
    scopeSelectorList({
      text:
        place.scope === null
          ? selectorText
          : scopedToRoot({
              selectors,
              root: place.scope.root
            }).join(", "),
      scope
    })
  );
  if (parsed.error !== undefined) {
    problems.push(`${file}: ${selectorText} { ... } is skipped: ${parsed.error}`);
    return;
  }

  rules.push({
    selectorText,
    selectors: parsed.value,
    declarations,
    media: place.media,
    containers: place.containers,
    scope: place.scope?.bounds ?? null,
    layer: place.layer
  });
}

// Inside `@scope (root)`, `:scope` is the root, `&` is the root without weight, and a selector with neither hangs
// from it (`.a` is `:where(root) .a`); `:global()` keeps the root out of the component's own scoping.
function scopedToRoot({ selectors, root }: { selectors: readonly string[]; root: string }) {
  return selectors.map(selector => {
    const isExplicit = selector.includes(SCOPE_PSEUDO) || selector.includes(NESTING_SELECTOR);
    const written = selector
      .replaceAll(SCOPE_PSEUDO, `:global(:is(${root}))`)
      .replaceAll(NESTING_SELECTOR, `:global(:where(${root}))`);
    return isExplicit ? written : `:global(:where(${root})) ${written}`;
  });
}

// The text between the parentheses that open at `open`, and where they close.
function parenthesised({ text, open }: { text: string; open: number }) {
  let depth = 0;
  for (let index = open; index < text.length; index += 1) {
    depth += text[index] === "(" ? 1 : 0;
    depth -= text[index] === ")" ? 1 : 0;

    if (depth === 0) {
      return {
        inner: text.slice(open + 1, index),
        end: index + 1
      };
    }
  }

  return null;
}

// `@scope (.card) to (.limit)`: the root and the optional limit, or the reason it is skipped.
function scopeOf({ context, prelude, place }: { context: Context; prelude: string; place: Place }) {
  const rest = prelude.slice(SCOPE_RULE.length).trim();
  const root = rest.startsWith("(")
    ? parenthesised({
        text: rest,
        open: 0
      })
    : null;
  const afterRoot = root ? rest.slice(root.end).trim() : "";
  const hasLimit = /^to\s*\(/iu.test(afterRoot);
  const limit = hasLimit
    ? parenthesised({
        text: afterRoot,
        open: afterRoot.indexOf("(")
      })
    : null;
  const isShape = root !== null && (afterRoot === "" || (limit !== null && limit.end === afterRoot.length));
  if (!isShape) {
    context.problems.push(
      `${context.file}: ${prelude} is skipped: write @scope (<root>) or @scope (<root>) to (<limit>)`
    );
    return null;
  }

  const rootText = scopeSelectorList({
    text: root.inner,
    scope: context.scope
  });
  const roots = parseSelectorList(rootText);
  const limits = limit
    ? parseSelectorList(
        scopeSelectorList({
          text: limit.inner,
          scope: undefined
        })
      )
    : succeed<readonly ComplexSelector[]>([]);
  if (roots.error !== undefined || limits.error !== undefined) {
    context.problems.push(`${context.file}: ${prelude} is skipped: ${roots.error ?? limits.error}`);
    return null;
  }

  return {
    ...place,
    scope: {
      root: rootText,
      bounds:
        limits.value.length === 0
          ? null
          : {
              roots: roots.value,
              limits: limits.value
            }
    }
  };
}

function layerName({ context, prelude, parent }: { context: Context; prelude: string; parent: string | null }) {
  const own = prelude.slice(LAYER_RULE.length).trim() || `anonymous-${context.layers.length}`;
  return parent === null ? own : `${parent}.${own}`;
}

function declareLayer({ context, name }: { context: Context; name: string }) {
  if (!context.layers.includes(name)) {
    context.layers.push(name);
  }
}

// `@layer a, b;` names layers, and so fixes their order, without a block.
function declareLayers({ context, statement, parent }: { context: Context; statement: string; parent: string | null }) {
  for (const name of splitList(statement.slice(LAYER_RULE.length))) {
    declareLayer({
      context,
      name: parent === null ? name : `${parent}.${name}`
    });
  }
}

// An `@media` or `@layer` block: the place its content sits in, or the reason it is skipped.
function placeOf({
  context,
  prelude,
  place,
  isNested = false
}: {
  context: Context;
  prelude: string;
  place: Place;
  isNested?: boolean;
}) {
  const lower = prelude.toLowerCase();
  if (lower.startsWith(CONTAINER_RULE)) {
    const query = parseContainerQuery(prelude.slice(CONTAINER_RULE.length));
    if (query.error !== undefined) {
      context.problems.push(`${context.file}: ${prelude} is skipped: ${query.error}`);
      return null;
    }

    return {
      ...place,
      containers: [...place.containers, query.value]
    };
  }

  if (lower.startsWith(SCOPE_RULE)) {
    if (isNested) {
      context.problems.push(`${context.file}: ${prelude} is skipped: @scope goes around rules, not inside one`);
      return null;
    }

    return scopeOf({
      context,
      prelude,
      place
    });
  }

  if (lower.startsWith(MEDIA_RULE)) {
    const query = parseMediaQuery(prelude.slice(MEDIA_RULE.length));
    if (query.error !== undefined) {
      context.problems.push(`${context.file}: ${prelude} is skipped: ${query.error}`);
      return null;
    }

    return {
      ...place,
      media: [...place.media, query.value]
    };
  }

  if (lower.startsWith(LAYER_RULE)) {
    const name = layerName({
      context,
      prelude,
      parent: place.layer
    });
    declareLayer({
      context,
      name
    });
    return {
      ...place,
      layer: name
    };
  }

  context.problems.push(`${context.file}: ${prelude.split(/\s/u)[0]} is not supported`);
  return null;
}

// What a rule's body holds: its declarations, then its nested rules, and the `@media` and `@layer` blocks that
// hold declarations for the same selectors.
function addRuleBlock({
  context,
  selectors,
  body,
  place
}: {
  context: Context;
  selectors: readonly string[];
  body: string;
  place: Place;
}) {
  const { declarations, nested } = splitBody(body);
  const own = parseDeclarations(declarations);
  if (own.length > 0) {
    pushRule({
      context,
      selectors,
      declarations: own,
      place
    });
  }

  for (const { prelude, body: inner } of nested) {
    if (prelude.startsWith("@")) {
      const inside = placeOf({
        context,
        prelude,
        place,
        isNested: true
      });
      if (inside !== null) {
        addRuleBlock({
          context,
          selectors,
          body: inner,
          place: inside
        });
      }

      continue;
    }

    addRuleBlock({
      context,
      selectors: resolveNested({
        parents: selectors,
        prelude
      }),
      body: inner,
      place
    });
  }
}

// A step's selector (`from`, `to`, `40%`): its offset, or null.
function keyframeOffset(selector: string) {
  const lower = selector.trim().toLowerCase();
  const named = KEYFRAME_NAMES[lower];
  const offset = named ?? (lower.endsWith("%") ? Number(lower.slice(0, -1)) : Number.NaN);
  return Number.isFinite(offset) && offset >= 0 && offset <= FULL_PERCENT ? offset : null;
}

// `@keyframes name { from { ... } 50%, 60% { ... } to { ... } }`: a later rule of the same name replaces it.
function addKeyframes({ context, prelude, from, to }: { context: Context; prelude: string; from: number; to: number }) {
  const { text, file, problems, keyframes } = context;
  const name = prelude.slice(KEYFRAMES_RULE.length).trim();
  if (!name) {
    problems.push(`${file}: ${prelude} needs a name`);
    return;
  }

  const frames: Keyframe[] = [];
  let cursor = from;
  while (cursor < to) {
    const open = text.indexOf("{", cursor);
    const isEnd = open < 0 || open >= to;
    if (isEnd) {
      break;
    }

    const close = blockEnd({
      text,
      start: open + 1
    });
    const declarations = parseDeclarations(text.slice(open + 1, close));
    for (const selector of splitList(text.slice(cursor, open))) {
      const offset = keyframeOffset(selector);
      if (offset === null) {
        problems.push(`${file}: "${selector}" in @keyframes ${name} is not from, to or a percentage`);
      } else {
        frames.push({
          offset,
          declarations
        });
      }
    }

    cursor = close + 1;
  }

  keyframes.set(
    name,
    frames.sort((left, right) => left.offset - right.offset)
  );
}

function parseBlock({ context, from, to, place }: { context: Context; from: number; to: number; place: Place }) {
  const { text, file, problems } = context;
  let cursor = from;
  while (cursor < to) {
    const open = text.indexOf("{", cursor);
    const semicolon = text.indexOf(";", cursor);
    const isStatement = semicolon >= 0 && (open < 0 || semicolon < open);
    if (isStatement) {
      const statement = text.slice(cursor, semicolon).trim();
      if (statement.toLowerCase().startsWith(LAYER_RULE)) {
        declareLayers({
          context,
          statement,
          parent: place.layer
        });
      } else {
        problems.push(`${file}: ${statement} is not supported`);
      }

      cursor = semicolon + 1;
      continue;
    }

    const isUnopened = open < 0 || open >= to;
    if (isUnopened) {
      return;
    }

    const prelude = text.slice(cursor, open).trim();
    const close = blockEnd({
      text,
      start: open + 1
    });
    if (prelude.toLowerCase().startsWith(KEYFRAMES_RULE)) {
      addKeyframes({
        context,
        prelude,
        from: open + 1,
        to: close
      });
    } else if (prelude.startsWith("@")) {
      const inside = placeOf({
        context,
        prelude,
        place
      });
      if (inside !== null) {
        parseBlock({
          context,
          from: open + 1,
          to: close,
          place: inside
        });
      }
    } else {
      addRuleBlock({
        context,
        selectors: splitList(prelude),
        body: text.slice(open + 1, close),
        place
      });
    }

    cursor = close + 1;
  }
}

/**
 * Reads a stylesheet: rules (nested ones written out, `&` resolved), `@media` and `@layer` blocks of rules, and
 * nothing else. Whatever it cannot use is named in `problems` and left out, never dropped silently.
 *
 * @param options - The stylesheet's text, the file it came from (named in every problem), and the scope class of a
 *   component's `<style>` (none for a plain `.css` file, whose rules are global).
 * @returns The rules, the layers and the problems.
 */
export function parseStylesheet({ css, file, scope }: { css: string; file: string; scope?: string | undefined }) {
  const text = css.replaceAll(COMMENT, "");
  const context: Context = {
    text,
    file,
    scope,
    rules: [],
    problems: [],
    layers: [],
    keyframes: new Map()
  };
  parseBlock({
    context,
    from: 0,
    to: text.length,
    place: {
      media: [],
      containers: [],
      layer: null,
      scope: null
    }
  });
  const sheet: ParsedStylesheet = {
    file,
    rules: context.rules,
    problems: context.problems,
    layers: context.layers,
    keyframes: context.keyframes,
    hasRelational: context.rules.some(rule => rule.selectorText.includes(":has("))
  };
  return sheet;
}
