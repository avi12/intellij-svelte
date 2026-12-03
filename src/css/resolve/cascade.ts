import { PART_KEYS, PART_TAGS } from "#src/css/selectors/parts.js";
import type { Part } from "#src/css/selectors/parts.js";
import { matchesSelector } from "#src/css/selectors/selector.js";
import type { ComplexSelector, StyleElement } from "#src/css/selectors/selector.js";
import { parseDeclarations } from "#src/css/stylesheet/parse.js";
import type { Declaration, ParsedStylesheet, ScopeBounds } from "#src/css/stylesheet/parse.js";
import {
  EngineKey,
  INHERITED_KEYS,
  isEngineKey,
  propertyOf,
  unsupportedReason,
  WireKey
} from "#src/css/values/properties.js";
import type { WireStyle, WireValue } from "#src/css/values/properties.js";
import { evaluateValue } from "#src/css/values/value.js";

import type { MediaEnvironment } from "./environment.ts";
import { resolveKeyframes } from "./keyframes.ts";
import type { ContainerQuery } from "./media.ts";

const INLINE_SPECIFICITY = Number.MAX_SAFE_INTEGER;
const VAR_CALL = /var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\)[^()]*)*))?\)/gu;
const MAX_VAR_DEPTH = 8;
const UNLAYERED = Number.MAX_SAFE_INTEGER;

/** An element that declares `container-type`: what a descendant's `@container` rule measures. */
export interface ContainerRef {
  /** The element's native id, which the host reports the size of. */
  readonly id: number;
  readonly names: readonly string[];

  /** Whether the type is `inline-size`: only the width is known, so a query on the height matches nothing. */
  readonly isInlineOnly: boolean;
}

/** The size of a container or a surface in CSS pixels, as the host reports it. */
export interface BoxSize {
  readonly width: number;
  readonly height: number;
}

/** What an element resolved to: its custom properties (inherited), the `style` attribute's object and its containers. */
export interface ComputedStyle {
  readonly custom: ReadonlyMap<string, string>;
  readonly wire: WireStyle;

  /** The containers the element sits in, the nearest first, and the element itself first when it is one. */
  readonly containers: readonly ContainerRef[];
}

/** What `computeStyle` needs besides the element. */
export interface CascadeInput {
  readonly element: StyleElement;
  readonly parent: ComputedStyle | null;
  readonly sheets: readonly ParsedStylesheet[];
  readonly environment: MediaEnvironment;

  /** The element's native id: what a container it declares is called, so the host can report its size. */
  readonly containerId?: number;

  /** The size the host reported for a container; absent until it did, and a query on an unsized container is false. */
  readonly containerSize?: (id: number) => BoxSize | undefined;

  /** Called with the reason an inline declaration or a `var()` value does nothing. */
  onProblem(message: string): void;
}

interface Match {
  readonly declaration: Declaration;
  readonly specificity: number;
  readonly order: number;
  readonly source: string;

  /** The rank of the rule's `@layer`; an unlayered rule is above every layer. */
  readonly layer: number;

  /** The part of the element the rule styles, `null` for the element itself. */
  readonly part: Part | null;

  /** Whether the selector names nothing but `*` or `:root`: a property that does nothing here is no mistake. */
  readonly isBroad: boolean;
}

// Replaces every `var(--name, fallback)` by the custom property's value, then by what that holds; null when a
// name has neither a value nor a fallback, or the chain does not end.
function substituteVariables({ value, custom }: { value: string; custom: ReadonlyMap<string, string> }) {
  let current = value;
  for (let depth = 0; depth < MAX_VAR_DEPTH && current.includes("var("); depth += 1) {
    let isMissing = false;
    current = current.replaceAll(VAR_CALL, (_call, name: string, fallback?: string) => {
      const found = custom.get(name) ?? fallback?.trim();
      isMissing ||= found === undefined;
      return found ?? "";
    });

    if (isMissing) {
      return null;
    }
  }

  return current.includes("var(") ? null : current;
}

// Layers rank in the order they were first written across the sheets; an unlayered rule outranks them all.
function layerRanks(sheets: readonly ParsedStylesheet[]) {
  const names = sheets.flatMap(sheet => sheet.layers);
  return new Map(names.map((name, index) => [name, index]));
}

// The nearest ancestor container (the nearest with the name, when the query names one) answers the query.
function matchesContainer({
  query,
  containers,
  environment,
  sizeOf
}: {
  query: ContainerQuery;
  containers: readonly ContainerRef[];
  environment: MediaEnvironment;
  sizeOf: NonNullable<CascadeInput["containerSize"]>;
}) {
  const container = containers.find(candidate => query.name === null || candidate.names.includes(query.name));
  const size = container && sizeOf(container.id);
  return (
    container !== undefined &&
    size !== undefined &&
    query.test({
      ...environment,
      width: size.width,
      height: container.isInlineOnly ? Number.NaN : size.height
    })
  );
}

function isMatchedByAny({ selectors, element }: { selectors: readonly ComplexSelector[]; element: StyleElement }) {
  return selectors.some(selector =>
    matchesSelector({
      selector,
      element
    })
  );
}

// A rule in `@scope (root) to (limit)` styles what is inside a root and not at or under a limit that is inside it.
function isInScope({ scope, element }: { scope: ScopeBounds; element: StyleElement }) {
  for (let current: StyleElement | null = element; current; current = current.parentElement) {
    if (
      isMatchedByAny({
        selectors: scope.limits,
        element: current
      })
    ) {
      return false;
    }

    if (
      isMatchedByAny({
        selectors: scope.roots,
        element: current
      })
    ) {
      return true;
    }
  }

  return false;
}

function collectMatches({
  element,
  sheets,
  environment,
  containers,
  sizeOf
}: Pick<CascadeInput, "element" | "sheets" | "environment"> & {
  containers: readonly ContainerRef[];
  sizeOf: NonNullable<CascadeInput["containerSize"]>;
}) {
  const matches: Match[] = [];
  const ranks = layerRanks(sheets);
  let order = 0;
  for (const sheet of sheets) {
    for (const rule of sheet.rules) {
      order += 1;
      const isActive =
        rule.media.every(query => query(environment)) &&
        rule.containers.every(query =>
          matchesContainer({
            query,
            containers,
            environment,
            sizeOf
          })
        ) &&
        (rule.scope === null ||
          isInScope({
            scope: rule.scope,
            element
          }));
      const selected = isActive
        ? rule.selectors.filter(selector =>
            matchesSelector({
              selector,
              element
            })
          )
        : [];
      // One rule can style the element and its parts at once (`button, button::placeholder`): each is ranked alone.
      const layer = rule.layer === null ? UNLAYERED : (ranks.get(rule.layer) ?? 0);
      for (const part of new Set(selected.map(selector => selector.pseudoElement))) {
        const subject = selected.filter(selector => selector.pseudoElement === part);
        matches.push(
          ...rule.declarations.map(declaration => ({
            declaration,
            specificity: Math.max(...subject.map(selector => selector.specificity)),
            order,
            part,
            isBroad: subject.every(selector => isBroadSelector(selector)),
            layer,
            source: `${sheet.file}: ${rule.selectorText}`
          }))
        );
      }
    }
  }

  return matches;
}

function isBroadSelector(selector: ComplexSelector) {
  const last = selector.compounds.at(-1);
  return last !== undefined && last.tag === null && last.classes.length === 0 && last.id === null;
}

function inlineMatches(element: StyleElement) {
  const text = element.attributes.get("style");
  return typeof text === "string"
    ? parseDeclarations(text).map((declaration, index) => ({
        declaration,
        specificity: INLINE_SPECIFICITY,
        order: index,
        layer: UNLAYERED,
        part: null,
        isBroad: false,
        source: `style="${text}"`
      }))
    : [];
}

// Layers decide before specificity; for `!important` the order of the layers is reversed.
function byLayer({ left, right }: { left: Match; right: Match }) {
  return left.declaration.isImportant ? right.layer - left.layer : left.layer - right.layer;
}

function byPrecedence({ left, right }: { left: Match; right: Match }) {
  return (
    Number(left.declaration.isImportant) - Number(right.declaration.isImportant) ||
    byLayer({
      left,
      right
    }) ||
    left.specificity - right.specificity ||
    left.order - right.order
  );
}

function inheritedOf(parent: ComputedStyle | null) {
  const inherited: Record<string, WireValue> = {};
  for (const [key, value] of Object.entries(parent?.wire ?? {})) {
    if (INHERITED_KEYS.has(key)) {
      inherited[key] = value;
    }
  }

  return inherited;
}

interface Application {
  readonly matches: readonly Match[];
  readonly element: StyleElement;
  readonly custom: Map<string, string>;
  readonly environment: MediaEnvironment;
  readonly wire: Record<string, WireValue>;
  readonly onProblem: CascadeInput["onProblem"];

  /** The style keys a part reads; the others are reported and left out. Absent for the element itself. */
  readonly allowedKeys?: readonly string[];
}

function ignoredReason({
  keys,
  appliesTo,
  tag,
  allowedKeys
}: {
  keys: readonly string[];
  appliesTo: readonly string[] | undefined;
  tag: string;
  allowedKeys: readonly string[] | undefined;
}) {
  if (allowedKeys && !keys.some(key => allowedKeys.includes(key))) {
    return `this part reads only ${allowedKeys.join(", ")}`;
  }

  if (!allowedKeys && appliesTo && !appliesTo.includes(tag)) {
    return `<${tag}> does not read it (it applies to ${appliesTo.map(name => `<${name}>`).join(", ")})`;
  }

  return null;
}

// Writes what the declarations say into `wire`: custom properties into `custom`, a property the element's tag
// or part does not read as a warning, a value that does not translate as one when it came from a `style`
// attribute or a `var()`.
function applyMatches({ matches, element, custom, environment, wire, onProblem, allowedKeys }: Application) {
  for (const { declaration, source, isBroad } of matches) {
    const { property, value } = declaration;
    if (property.startsWith("--")) {
      if (!allowedKeys) {
        custom.set(property, value);
      }

      continue;
    }

    const definition = propertyOf(property);
    const substituted = substituteVariables({
      value,
      custom
    });
    const resolved =
      substituted === null
        ? null
        : evaluateValue({
            value: substituted,
            isDark: environment.isDark
          });
    if (resolved === null) {
      onProblem(`${source} { ${property}: ${value} } uses a custom property that is not set`);
      continue;
    }

    const translation = definition?.translate(resolved);
    if (!translation || translation.error !== undefined) {
      const isInline = source.startsWith("style=");
      const isVariable = resolved !== value;
      if (isInline || isVariable) {
        onProblem(`${source} { ${property}: ${value} } ${translation?.error ?? unsupportedReason(property)}`);
      }

      continue;
    }

    const ignoredBy = ignoredReason({
      keys: definition?.keys ?? [],
      appliesTo: definition?.appliesTo,
      tag: element.name,
      allowedKeys
    });
    if (ignoredBy !== null) {
      if (!isBroad) {
        onProblem(`${source} { ${property}: ${value} } does nothing: ${ignoredBy}`);
      }

      continue;
    }

    Object.assign(wire, translation.value);
  }
}

// The rules of each part the element has, resolved apart from the element's own.
function partsOf({ matches, element, custom, environment, onProblem }: Omit<Application, "wire" | "allowedKeys">) {
  const parts: Record<string, WireStyle> = {};
  const named = new Set(matches.flatMap(match => (match.part === null ? [] : [match.part])));
  for (const part of named) {
    const partMatches = matches.filter(match => match.part === part);
    if (!PART_TAGS[part].includes(element.name)) {
      const tags = PART_TAGS[part].map(tag => `<${tag}>`).join(", ");
      const source = partMatches.find(match => !match.isBroad)?.source;
      if (source !== undefined) {
        onProblem(`${source} does nothing: <${element.name}> has no ::${part} (it is on ${tags})`);
      }

      continue;
    }

    const wire: Record<string, WireValue> = {};
    applyMatches({
      matches: partMatches,
      element,
      custom,
      environment,
      onProblem,
      wire,
      allowedKeys: PART_KEYS[part]
    });
    const written = Object.fromEntries(Object.entries(wire).filter(([, value]) => value !== null));
    if (Object.keys(written).length > 0) {
      parts[part] = written;
    }
  }

  return parts;
}

/**
 * Resolves what the stylesheets and the element's own `style` say about it: the declarations of every matching
 * rule, in the order of `!important`, specificity and appearance; `var()` read from the custom properties it
 * inherits; each value translated to the keys of the `style` attribute. The inherited properties start from the
 * parent's.
 *
 * @param input - The element, its parent's result, the stylesheets and the environment.
 * @returns The element's custom properties and its `style` attribute's object, with no key set to `null`.
 */
export function computeStyle({
  element,
  parent,
  sheets,
  environment,
  containerId = -1,
  containerSize = () => undefined,
  onProblem
}: CascadeInput) {
  const ancestors = parent?.containers ?? [];
  const matches = [
    ...collectMatches({
      element,
      sheets,
      environment,
      containers: ancestors,
      sizeOf: containerSize
    }),
    ...inlineMatches(element)
  ].sort((left, right) =>
    byPrecedence({
      left,
      right
    })
  );
  const custom = new Map(parent?.custom);
  const wire: Record<string, WireValue> = inheritedOf(parent);
  applyMatches({
    matches: matches.filter(match => match.part === null),
    element,
    custom,
    environment,
    onProblem,
    wire
  });
  const parts = partsOf({
    matches,
    element,
    custom,
    environment,
    onProblem
  });
  if (Object.keys(parts).length > 0) {
    wire[WireKey.PARTS] = parts;
  }

  applyAnimation({
    wire,
    sheets,
    custom,
    environment,
    onProblem
  });
  const engine = takeEngineKeys(wire);
  applyAspectRatio({
    ratio: engine[EngineKey.ASPECT_RATIO],
    wire,
    element,
    onProblem
  });
  const type = engine[EngineKey.CONTAINER_TYPE];
  const names = engine[EngineKey.CONTAINER_NAME];
  const own: ContainerRef[] =
    typeof type === "string"
      ? [
          {
            id: containerId,
            names: typeof names === "string" ? names.split(" ") : [],
            isInlineOnly: type === "inline-size"
          }
        ]
      : [];
  return {
    custom,
    wire: Object.fromEntries(Object.entries(wire).filter(([, value]) => value !== null)),
    containers: [...own, ...ancestors]
  };
}

// `animation-name` is the engine's: the host gets the steps of the rule it names, with the timing keys.
function applyAnimation({
  wire,
  sheets,
  custom,
  environment,
  onProblem
}: Pick<CascadeInput, "sheets" | "environment" | "onProblem"> & {
  wire: Record<string, WireValue>;
  custom: ReadonlyMap<string, string>;
}) {
  const name = wire[EngineKey.ANIMATION_NAME];
  if (typeof name !== "string") {
    return;
  }

  const steps = resolveKeyframes({
    name,
    sheets,
    resolveValue(value) {
      const substituted = substituteVariables({
        value,
        custom
      });
      return substituted === null
        ? null
        : evaluateValue({
            value: substituted,
            isDark: environment.isDark
          });
    },
    onProblem
  });
  if (steps === null) {
    for (const key of Object.keys(wire).filter(key => key.startsWith("animation"))) {
      delete wire[key];
    }

    return;
  }

  wire[WireKey.KEYFRAMES] = steps;
}

// The keys the engine reads itself come out of the object the host gets.
function takeEngineKeys(wire: Record<string, WireValue>) {
  const engine: Record<string, WireValue> = {};
  for (const key of Object.keys(wire)) {
    if (isEngineKey(key)) {
      engine[key] = wire[key] ?? null;
      delete wire[key];
    }
  }

  return engine;
}

// `aspect-ratio` sizes the side that has no size from the one that has, in px; a box with neither is warned.
function applyAspectRatio({
  ratio,
  wire,
  element,
  onProblem
}: {
  ratio: WireValue | undefined;
  wire: Record<string, WireValue>;
  element: StyleElement;
  onProblem: CascadeInput["onProblem"];
}) {
  if (typeof ratio !== "number") {
    return;
  }

  const { [WireKey.WIDTH]: width, [WireKey.HEIGHT]: height } = wire;
  if (typeof width === "number" && typeof height !== "number") {
    wire[WireKey.HEIGHT] = Math.round(width / ratio);
  } else if (typeof height === "number" && typeof width !== "number") {
    wire[WireKey.WIDTH] = Math.round(height * ratio);
  } else if (typeof width !== "number") {
    onProblem(
      `<${element.name}> has an aspect-ratio of ${ratio} and no width or height in px to size the other side from, so it does nothing`
    );
  }
}
