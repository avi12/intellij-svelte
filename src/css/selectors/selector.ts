import { fail, succeed } from "#src/css/values/result.js";

import { PSEUDO_ELEMENTS } from "./parts.ts";
import type { Part } from "./parts.ts";
import { hostStatesOf } from "./states.ts";

// Selectors the tree can answer: tag (a component's tag name, `panel`, `text-field`...), class, id, `*`, `:root`,
// the state pseudo-classes, `[attribute]` tests, the pseudo-elements of `parts.ts`, `:not()`, `:global()` (a
// no-op: every style applies to the whole tree), and the descendant and child combinators.

const COMBINATOR = {
  DESCENDANT: " ",
  CHILD: ">"
} as const;
type Combinator = (typeof COMBINATOR)[keyof typeof COMBINATOR];

const TABS = "tabs";
const TAB = "tab";

/** The pseudo-classes a selector may name without arguments. */
export const SIMPLE_PSEUDOS = [
  "root",
  "disabled",
  "enabled",
  "hover",
  "active",
  "focus",
  "checked",
  "indeterminate"
] as const;
/** One member of `SIMPLE_PSEUDOS`. */
export type SimplePseudo = (typeof SIMPLE_PSEUDOS)[number];

/** The tags a pseudo-class is about; one not listed here is about every tag. */
export const PSEUDO_CLASS_TAGS: Readonly<Partial<Record<SimplePseudo, readonly string[]>>> = {
  checked: ["check-box", "switch", TAB],
  indeterminate: ["progress-bar"]
};
const HOST_PSEUDOS: readonly string[] = ["hover", "active", "focus"];
const ATTRIBUTE_TEST = /^\[\s*([\w-]+)\s*(?:([~|^$*]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\s\]]*))\s*)?\]/u;

const GROUP_PSEUDOS: readonly string[] = ["not", "is", "where"];
const IDENTIFIER = /^-?[_a-z][\w-]*/iu;
const GLOBAL_WRAPPER = /:global\(([^()]*)\)/gu;
const GLOBAL_BARE = /:global\b\s*/gu;
class SelectorError extends Error {}

const ID_WEIGHT = 10_000;
const CLASS_WEIGHT = 100;

/** What an element offers a selector to ask about; the tree's `ElementNode` is one. */
export interface StyleElement {
  readonly name: string;
  readonly attributes: ReadonlyMap<string, unknown>;
  readonly parentElement: StyleElement | null;

  /** The element's children, which the selector reads only to find a tab's index; absent is none. */
  readonly children?: readonly object[];
}

/** One `[name]`, `[name=value]` or `[name^=value]` test. */
interface AttributeTest {
  readonly name: string;
  readonly operator: string | null;
  readonly expected: string;
}

interface Compound {
  tag: string | null;
  id: string | null;
  classes: string[];
  pseudos: SimplePseudo[];
  attributes: AttributeTest[];

  /** The part a pseudo-element names, `::placeholder` or `::-webkit-progress-value`. */
  pseudoElement: Part | null;

  /** `:is()`, `:where()` and `:not()`: selector lists the element must match, or must not. */
  groups: Group[];
}

interface Group {
  readonly isNegated: boolean;
  readonly isWeightless: boolean;
  readonly selectors: readonly ComplexSelector[];

  /** `:has()` only: how each selector hangs from the element, a child or a descendant of it. */
  readonly relations?: readonly Combinator[];
}

/** Where a `:has()` selector is anchored: its leftmost compound must be a child, or a descendant, of the element. */
interface Anchor {
  readonly element: StyleElement;
  readonly relation: Combinator;
}

/** A selector parsed: its compounds from the left, and the combinator before each compound after the first. */
export interface ComplexSelector {
  readonly compounds: readonly Compound[];
  readonly combinators: readonly Combinator[];
  readonly specificity: number;

  /** The part of the element the rule styles, `null` for the element itself. */
  readonly pseudoElement: Part | null;

  /** Whether a state the host reports (`:hover`, `:active`, `:focus`) decides the match. */
  readonly isStateful: boolean;
}

function isSimplePseudo(name: string): name is SimplePseudo {
  return SIMPLE_PSEUDOS.some(pseudo => pseudo === name);
}

function emptyCompound() {
  const compound: Compound = {
    tag: null,
    id: null,
    classes: [],
    pseudos: [],
    attributes: [],
    pseudoElement: null,
    groups: []
  };
  return compound;
}

function isStatefulCompound(compound: Compound) {
  return (
    compound.pseudos.some(pseudo => HOST_PSEUDOS.includes(pseudo)) ||
    compound.groups.some(group => group.selectors.some(selector => selector.isStateful))
  );
}

function specificityOf(compounds: readonly Compound[]) {
  let total = 0;
  for (const compound of compounds) {
    total += compound.id ? ID_WEIGHT : 0;
    total += (compound.classes.length + compound.pseudos.length + compound.attributes.length) * CLASS_WEIGHT;
    total += compound.tag ? 1 : 0;
    for (const group of compound.groups) {
      total += group.isWeightless ? 0 : Math.max(0, ...group.selectors.map(selector => selector.specificity));
    }
  }

  return total;
}

// The index of the `)` that closes the one at `start - 1`.
function groupEnd({ text, start }: { text: string; start: number }) {
  let depth = 1;
  for (let index = start; index < text.length; index += 1) {
    depth += text[index] === "(" ? 1 : 0;
    depth -= text[index] === ")" ? 1 : 0;

    if (depth === 0) {
      return index;
    }
  }

  throw new SelectorError(`"${text}" has a "(" that is never closed`);
}

function readName({ text, at }: { text: string; at: number }) {
  const name = IDENTIFIER.exec(text.slice(at))?.[0];
  if (name === undefined) {
    throw new SelectorError(`cannot read "${text.slice(at)}"`);
  }

  return name;
}

// Each of these reads one part of a compound at `at` and returns where the next part starts; a selector the tree
// cannot answer throws, and `parseSelector` reports it.
function readPseudoElement({ text, at, compound }: { text: string; at: number; compound: Compound }) {
  const name = readName({
    text,
    at: at + 2
  });
  const part = PSEUDO_ELEMENTS[name.toLowerCase()];
  if (part === undefined) {
    const supported = Object.keys(PSEUDO_ELEMENTS)
      .map(element => `::${element}`)
      .join(", ");
    throw new SelectorError(`::${name} is not supported (supported: ${supported})`);
  }

  compound.pseudoElement = part;
  return at + 2 + name.length;
}

function readAttribute({ text, at, compound }: { text: string; at: number; compound: Compound }) {
  const match = ATTRIBUTE_TEST.exec(text.slice(at));
  if (!match) {
    throw new SelectorError(`cannot read "${text.slice(at)}" as [attribute], [attribute=value], ^=, $=, *=, ~= or |=`);
  }

  const [whole = "", name = "", operator, quoted, single, bare] = match;
  compound.attributes.push({
    name,
    operator: operator ?? null,
    expected: quoted ?? single ?? bare ?? ""
  });
  return at + whole.length;
}

function readPseudo({ text, at, compound }: { text: string; at: number; compound: Compound }) {
  if (text[at + 1] === ":") {
    return readPseudoElement({
      text,
      at,
      compound
    });
  }

  const name = readName({
    text,
    at: at + 1
  });
  const end = at + 1 + name.length;
  if (name === "has" && text[end] === "(") {
    const close = groupEnd({
      text,
      start: end + 1
    });
    const relative = readRelativeList(text.slice(end + 1, close));
    compound.groups.push({
      isNegated: false,
      isWeightless: false,
      selectors: relative.map(({ selector }) => selector),
      relations: relative.map(({ relation }) => relation)
    });
    return close + 1;
  }

  const isGroup = GROUP_PSEUDOS.includes(name) && text[end] === "(";
  if (isGroup) {
    const close = groupEnd({
      text,
      start: end + 1
    });
    compound.groups.push({
      isNegated: name === "not",
      isWeightless: name === "where",
      selectors: readSelectorList(text.slice(end + 1, close))
    });
    return close + 1;
  }

  if (!isSimplePseudo(name)) {
    const supported = SIMPLE_PSEUDOS.map(pseudo => `:${pseudo}`).join(", ");
    throw new SelectorError(`:${name} is not supported (supported: ${supported}, :not(), :is(), :where(), :has())`);
  }

  compound.pseudos.push(name);
  return end;
}

function readCompoundPart({ text, at, compound }: { text: string; at: number; compound: Compound }) {
  const character = text[at];
  if (character === "[") {
    return readAttribute({
      text,
      at,
      compound
    });
  }

  if (character === ":") {
    return readPseudo({
      text,
      at,
      compound
    });
  }

  const isTag = character !== "." && character !== "#";
  if (isTag) {
    const tag =
      character === "*"
        ? "*"
        : readName({
            text,
            at
          });
    compound.tag = tag === "*" ? null : tag.toLowerCase();
    return at + tag.length;
  }

  const name = readName({
    text,
    at: at + 1
  });
  if (character === ".") {
    compound.classes.push(name);
  } else {
    compound.id = name;
  }

  return at + 1 + name.length;
}

// `:has(> .a, .b .c)`: each selector of the list, with whether it hangs from the element as a child or a descendant.
function readRelativeList(text: string) {
  return splitList(text).map(item => {
    const first = item.trim()[0];
    if (first === "+" || first === "~") {
      throw new SelectorError(`:has(${item}) is not supported: write a descendant or child selector (".a", "> .a")`);
    }

    const isChild = first === COMBINATOR.CHILD;
    return {
      relation: isChild ? COMBINATOR.CHILD : COMBINATOR.DESCENDANT,
      selector: readSelector(isChild ? item.trim().slice(1) : item)
    };
  });
}

function readSelector(text: string) {
  const source = text
    .replaceAll(GLOBAL_WRAPPER, "$1")
    .replaceAll(GLOBAL_BARE, "")
    .replaceAll(/\s+/gu, " ")
    .replaceAll(/ ?> ?/gu, ">")
    .trim();
  if (source === "") {
    throw new SelectorError("an empty selector");
  }

  const compounds: Compound[] = [];
  const combinators: Combinator[] = [];
  let compound = emptyCompound();
  let isPending = true;
  let cursor = 0;
  while (cursor < source.length) {
    const character = source[cursor] ?? "";
    const isCombinator = character === " " || character === ">";
    if (isCombinator) {
      compounds.push(compound);
      compound = emptyCompound();
      combinators.push(character === ">" ? COMBINATOR.CHILD : COMBINATOR.DESCENDANT);
      isPending = true;
      cursor += 1;
      continue;
    }

    cursor = readCompoundPart({
      text: source,
      at: cursor,
      compound
    });
    isPending = false;
  }

  if (isPending) {
    throw new SelectorError(`"${text}" ends with a combinator`);
  }

  compounds.push(compound);
  return {
    compounds,
    combinators,
    specificity: specificityOf(compounds),
    pseudoElement: compound.pseudoElement,
    isStateful: compounds.some(isStatefulCompound)
  };
}

function readSelectorList(text: string) {
  return splitList(text).map(readSelector);
}

function attempt<Value>(read: () => Value) {
  try {
    return succeed(read());
  } catch (error) {
    if (error instanceof SelectorError) {
      return fail(error.message);
    }

    throw error;
  }
}

/**
 * Parses one selector.
 *
 * @param text - A selector without commas: `.row > button:not(.primary)`.
 * @returns The selector, or the reason it is not supported.
 */
export function parseSelector(text: string) {
  return attempt(() => readSelector(text));
}

/**
 * Parses a comma-separated list of selectors; one that is not supported fails the list.
 *
 * @param text - `.a, .b > button`.
 * @returns The selectors, or the first reason.
 */
export function parseSelectorList(text: string) {
  return attempt(() => readSelectorList(text));
}

/**
 * Splits at the commas outside parentheses.
 *
 * @param text - A comma-separated list.
 * @returns The trimmed parts.
 */
export function splitList(text: string) {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const character of text) {
    depth += character === "(" ? 1 : 0;
    depth -= character === ")" ? 1 : 0;
    const isSeparator = character === "," && depth === 0;
    if (isSeparator) {
      parts.push(current.trim());
      current = "";
      continue;
    }

    current += character;
  }

  parts.push(current.trim());
  return parts.filter(Boolean);
}

function classesOf(element: StyleElement) {
  return String(element.attributes.get("class") ?? "")
    .split(/\s+/u)
    .filter(Boolean);
}

// Everything of a compound but its `:not()`s.
function matchesSimple({ compound, element }: { compound: Compound; element: StyleElement }) {
  const classes = classesOf(element);
  const isMatching =
    (compound.tag === null || compound.tag === element.name) &&
    (compound.id === null || compound.id === element.attributes.get("id")) &&
    compound.classes.every(name => classes.includes(name)) &&
    compound.attributes.every(test =>
      matchesAttribute({
        test,
        element
      })
    ) &&
    compound.pseudos.every(pseudo =>
      matchesPseudo({
        pseudo,
        element
      })
    );
  return isMatching;
}

function elementChildrenOf(element: StyleElement) {
  return (element.children ?? []).filter((child): child is StyleElement => "attributes" in child);
}

// Whether a descendant of the element matches a `:has()` selector that hangs from it.
function hasDescendantMatching({
  selector,
  relation,
  anchor
}: {
  selector: ComplexSelector;
  relation: Combinator;
  anchor: StyleElement;
}) {
  const pending = [...elementChildrenOf(anchor)];
  for (let current = pending.pop(); current; current = pending.pop()) {
    const isMatching = matchesSelector({
      selector,
      element: current,
      anchor: {
        element: anchor,
        relation
      }
    });
    if (isMatching) {
      return true;
    }

    pending.push(...elementChildrenOf(current));
  }

  return false;
}

function isInAnchor({ element, anchor }: { element: StyleElement; anchor: Anchor }) {
  if (anchor.relation === COMBINATOR.CHILD) {
    return element.parentElement === anchor.element;
  }

  for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) {
    if (ancestor === anchor.element) {
      return true;
    }
  }

  return false;
}

function matchesCompound({ compound, element }: { compound: Compound; element: StyleElement }) {
  const isGrouped = compound.groups.every(group => {
    const { relations } = group;
    const isMatching = group.selectors.some((selector, index) =>
      relations
        ? hasDescendantMatching({
            selector,
            relation: relations[index] ?? COMBINATOR.DESCENDANT,
            anchor: element
          })
        : matchesSelector({
            selector,
            element
          })
    );
    return isMatching !== group.isNegated;
  });
  return (
    isGrouped &&
    matchesSimple({
      compound,
      element
    })
  );
}

// A tab is selected when its tabs parent says its index is; the other attributes are the element's own.
function isSelectedTab(element: StyleElement) {
  const parent = element.parentElement;
  const isTabOfTabs = element.name === TAB && parent?.name === TABS;
  if (!parent || !isTabOfTabs) {
    return false;
  }

  const elements = (parent.children ?? []).filter(child => "attributes" in child);
  const index = elements.indexOf(element);
  const isSelected = parent.attributes.get("selectedIndex") === index;
  return index !== -1 && isSelected;
}

function attributeOf({ name, element }: { name: string; element: StyleElement }) {
  const isTabSelection = name === "aria-selected" && element.name === TAB;
  if (isTabSelection) {
    return String(isSelectedTab(element));
  }

  const value = element.attributes.get(name);
  return value === undefined || value === null ? null : String(value);
}

function matchesAttribute({ test, element }: { test: AttributeTest; element: StyleElement }) {
  const actual = attributeOf({
    name: test.name,
    element
  });
  const { operator, expected } = test;
  if (actual === null) {
    return false;
  }

  const tests: Readonly<Record<string, boolean>> = {
    "=": actual === expected,
    "~=": actual.split(/s+/u).includes(expected),
    "|=": actual === expected || actual.startsWith(`${expected}-`),
    "^=": expected !== "" && actual.startsWith(expected),
    "$=": expected !== "" && actual.endsWith(expected),
    "*=": expected !== "" && actual.includes(expected)
  };
  return operator === null || tests[operator] === true;
}

function matchesPseudo({ pseudo, element }: { pseudo: SimplePseudo; element: StyleElement }) {
  const isDisabled = element.attributes.get("isEnabled") === false;
  const isChecked = element.attributes.get("isSelected") === true || isSelectedTab(element);
  const matchers: Readonly<Record<SimplePseudo, boolean>> = {
    root: element.parentElement === null,
    disabled: isDisabled,
    enabled: !isDisabled,
    hover: hostStatesOf(element).has("hover"),
    active: hostStatesOf(element).has("active"),
    focus: hostStatesOf(element).has("focus"),
    checked: isChecked,
    indeterminate: element.attributes.get("isIndeterminate") === true
  };
  return matchers[pseudo];
}

function matchesFrom({
  selector,
  index,
  element,
  anchor
}: {
  selector: ComplexSelector;
  index: number;
  element: StyleElement;
  anchor?: Anchor | undefined;
}) {
  const compound = selector.compounds[index];
  if (
    !compound ||
    !matchesCompound({
      compound,
      element
    })
  ) {
    return false;
  }

  if (index === 0) {
    return (
      anchor === undefined ||
      isInAnchor({
        element,
        anchor
      })
    );
  }

  const isChild = selector.combinators[index - 1] === COMBINATOR.CHILD;
  let ancestor = element.parentElement;
  while (ancestor) {
    if (
      matchesFrom({
        selector,
        index: index - 1,
        element: ancestor,
        anchor
      })
    ) {
      return true;
    }

    if (isChild) {
      return false;
    }

    ancestor = ancestor.parentElement;
  }

  return false;
}

/**
 * Whether an element is one the selector picks, matched from the right as a browser does.
 *
 * @param options - The selector and the element.
 * @returns `true` when it matches.
 */
export function matchesSelector({
  selector,
  element,
  anchor
}: {
  selector: ComplexSelector;
  element: StyleElement;
  anchor?: Anchor | undefined;
}) {
  return matchesFrom({
    selector,
    index: selector.compounds.length - 1,
    element,
    anchor
  });
}
