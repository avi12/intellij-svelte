// Visitors and CSS-like selectors over the tree `readSyntaxTree` returns. The whole tree crosses once, so walking
// it costs no more round trips to the IDE.

import type { SyntaxNode } from "#src/protocol/areas/editor/syntax-tree.js";

/** What a visitor returns to change the walk: leave a node's parts out, or end it. */
export const WalkAction = {
  SKIP: "skip",
  STOP: "stop"
} as const;
/** A value of {@link WalkAction}. */
export type WalkAction = (typeof WalkAction)[keyof typeof WalkAction];

/** Where a visited node is. */
export interface WalkContext {
  /** Its parent; undefined for the node the walk started at. */
  readonly parent: SyntaxNode | undefined;
  /** The nodes around it, the outermost first. */
  readonly ancestors: readonly SyntaxNode[];
}

/** Called with each node of its type. */
export type SyntaxVisitor = (node: SyntaxNode, context: WalkContext) => WalkAction | void;

/** The visitors by node type; `"*"` hears every node, before the one of its type. */
export type SyntaxVisitors = Readonly<Record<string, SyntaxVisitor>>;

const ANY = "*";

/** A node still to be visited. */
interface Pending {
  readonly node: SyntaxNode;
  readonly ancestors: readonly SyntaxNode[];
}

/**
 * Visits a node and everything inside it in the order of the text, as an ESTree walker does.
 *
 * @param walk - The node to start at and the visitors by node type.
 * @example
 *   const names: string[] = [];
 *   walkSyntaxTree({ node: tree, visitors: { function: node => void names.push(node.name ?? "") } });
 */
export function walkSyntaxTree({ node, visitors }: { node: SyntaxNode; visitors: SyntaxVisitors }) {
  // Without recursion: a long chain of operators makes the tree very deep
  const open: Pending[] = [
    {
      node,
      ancestors: []
    }
  ];
  for (let next = open.pop(); next !== undefined; next = open.pop()) {
    const { node: current, ancestors } = next;
    const context = {
      parent: ancestors.at(-1),
      ancestors
    };
    const every = visitors[ANY]?.(current, context);
    const isStoppedEarly = every === WalkAction.STOP;
    if (isStoppedEarly) {
      return;
    }

    const typed = visitors[current.type]?.(current, context);
    const isStopped = typed === WalkAction.STOP;
    if (isStopped) {
      return;
    }

    const isSkipped = [every, typed].includes(WalkAction.SKIP);
    if (isSkipped) {
      continue;
    }

    const inside = [...ancestors, current];
    for (const child of current.children.toReversed()) {
      open.push({
        node: child,
        ancestors: inside
      });
    }
  }
}

/** The attributes of a node a selector can test. */
const ATTRIBUTES = ["name", "error", "type"] as const;

interface AttributeTest {
  readonly attribute: (typeof ATTRIBUTES)[number];
  readonly value: string | undefined;
}

interface Compound {
  readonly type: string;
  readonly tests: readonly AttributeTest[];
  /** Whether the compound before it must be the parent, not just any ancestor. */
  readonly isChild: boolean;
}

const TOKEN =
  /\s*(?:(?<comma>,)|(?<child>>)|\[\s*(?<attribute>\w+)\s*(?:=\s*(?:"(?<double>[^"]*)"|'(?<single>[^']*)'|(?<bare>[^\]\s]+))\s*)?\]|"(?<quoted>[^"]*)"|'(?<quotedSingle>[^']*)'|(?<type>[^\s,>["']+))/uy;

function attributeNamed({ name, selector }: { name: string; selector: string }) {
  const found = ATTRIBUTES.find(attribute => attribute === name);
  if (found === undefined) {
    throw new Error(`"${selector}": [${name}] is not an attribute of a node; use ${ATTRIBUTES.join(", ")}`);
  }

  return found;
}

/** The alternatives of a selector, each its compounds in order. */
function parseSelector(selector: string) {
  const alternatives: Compound[][] = [[]];
  let isChild = false;
  let end = 0;
  let isJoined = false;
  function failure() {
    return new Error(`"${selector}" is not a selector, such as 'class > method[name=main] identifier'`);
  }

  TOKEN.lastIndex = 0;
  for (let match = TOKEN.exec(selector); match !== null; match = TOKEN.exec(selector)) {
    const { comma, child, attribute, double, single, bare, quoted, quotedSingle, type } = match.groups ?? {};
    const compounds = alternatives.at(-1) ?? [];
    const isSpaced = /^\s/u.test(match[0]);
    end = TOKEN.lastIndex;
    const isCombinator = comma !== undefined || child !== undefined;
    if (isCombinator) {
      const isDangling = compounds.length === 0 || isChild;
      if (isDangling) {
        throw failure();
      }

      isChild = child !== undefined;
      isJoined = false;
      const isAlternative = comma !== undefined;
      if (isAlternative) {
        alternatives.push([]);
      }

      continue;
    }

    const test =
      attribute === undefined
        ? undefined
        : {
            attribute: attributeNamed({
              name: attribute,
              selector
            }),
            value: double ?? single ?? bare
          };
    const last = compounds.at(-1);
    const isOfLast = test !== undefined && isJoined && !isSpaced && last !== undefined;
    if (isOfLast) {
      compounds[compounds.length - 1] = {
        ...last,
        tests: [...last.tests, test]
      };
      continue;
    }

    compounds.push({
      type: type ?? quoted ?? quotedSingle ?? ANY,
      tests: test === undefined ? [] : [test],
      isChild
    });
    isChild = false;
    isJoined = true;
  }

  const hasRest = selector.slice(end).trim() !== "";
  const isIncomplete = hasRest || isChild || alternatives.some(compounds => compounds.length === 0);
  if (isIncomplete) {
    throw failure();
  }

  return alternatives;
}

function isMatch({ node, compound: { type, tests } }: { node: SyntaxNode; compound: Compound }) {
  const isOtherType = type !== ANY && node.type !== type;
  if (isOtherType) {
    return false;
  }

  return tests.every(({ attribute, value }) => {
    const actual = node[attribute];
    return value === undefined ? actual !== undefined && actual !== null : actual === value;
  });
}

/** Whether the compounds before the last one are found, in order, among the ancestors. */
function isUnder({ compounds, ancestors }: { compounds: readonly Compound[]; ancestors: readonly SyntaxNode[] }) {
  const own = compounds.at(-1);
  const rest = compounds.slice(0, -1);
  const wanted = rest.at(-1);
  const isOutermost = own === undefined || wanted === undefined;
  if (isOutermost) {
    return true;
  }

  const lowest = own.isChild ? ancestors.length - 1 : 0;
  // A loop, as TypeScript infers no return type through a recursive callback
  for (const [i, ancestor] of ancestors.entries()) {
    const isFitting =
      i >= lowest &&
      isMatch({
        node: ancestor,
        compound: wanted
      });
    const isFound =
      isFitting &&
      isUnder({
        compounds: rest,
        ancestors: ancestors.slice(0, i)
      });
    if (isFound) {
      return true;
    }
  }

  return false;
}

/**
 * Every node of the tree that matches a CSS-like selector, in the order of the text: types (quoted when they hold a
 * space), `*`, descendants, `>` children, `,` alternatives and `[name=…]`, `[error]`.
 *
 * @param query - The tree and the selector.
 * @returns The matching nodes, the tree's own node among them when it matches.
 * @throws {Error} For a selector that cannot be read.
 * @example
 *   const methods = querySelectorAll({ node: tree, selector: "class > method[name=main]" });
 */
export function querySelectorAll({ node, selector }: { node: SyntaxNode; selector: string }) {
  const alternatives = parseSelector(selector);
  const found: SyntaxNode[] = [];
  walkSyntaxTree({
    node,
    visitors: {
      [ANY](current, { ancestors }) {
        const isFound = alternatives.some(compounds => {
          const own = compounds.at(-1);
          return (
            own !== undefined &&
            isMatch({
              node: current,
              compound: own
            }) &&
            isUnder({
              compounds,
              ancestors
            })
          );
        });
        if (isFound) {
          found.push(current);
        }
      }
    }
  });
  return found;
}

/**
 * The first node {@link querySelectorAll} finds.
 *
 * @param query - The tree and the selector.
 * @returns The node, or null when none matches.
 * @example
 *   const main = querySelector({ node: tree, selector: "function[name=main]" });
 */
export function querySelector(query: { node: SyntaxNode; selector: string }) {
  const [first = null] = querySelectorAll(query);
  return first;
}
