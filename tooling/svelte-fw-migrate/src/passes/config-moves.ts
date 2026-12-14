import { type AstNode, keyName, nodeField, nodeList } from "#migrate/core/ast.js";
import { frameworkCalls, type PassContext } from "#migrate/core/bindings.js";
import type { Unit } from "#migrate/core/unit.js";

const PATH_SEPARATOR = ".";

/** Keys still to be written under an object that exists, each a text or a nested tree */
interface Tree {
  [key: string]: string | Tree;
}

function propertiesOf(object: AstNode) {
  return nodeList({
    node: object,
    field: "properties"
  });
}

/** The property of an object literal with this key */
function propertyNamed({ object, name }: { object: AstNode; name: string }) {
  return propertiesOf(object).find(property => keyName(property) === name);
}

/** Walks the existing nested objects along a path; stops at the first key that is absent or not an object literal */
function descend({ root, path }: { root: AstNode; path: readonly string[] }) {
  let parent = root;
  for (const [index, segment] of path.entries()) {
    const next = propertyNamed({
      object: parent,
      name: segment
    });
    const value =
      next &&
      nodeField({
        node: next,
        field: "value"
      });
    const isLast = index === path.length - 1;
    if (!next || isLast || value?.type !== "ObjectExpression") {
      return {
        parent,
        rest: path.slice(index),
        blocker: next && !isLast && value?.type !== "ObjectExpression" ? next : undefined
      };
    }

    parent = value;
  }
  return {
    parent,
    rest: [],
    blocker: undefined
  };
}

/** Adds a path to a tree; false when a key of it is already taken there */
function addPath({ tree, path, text }: { tree: Tree; path: readonly string[]; text: string }) {
  const [head, ...tail] = path;
  if (head === undefined) {
    return false;
  }

  const existing = tree[head];
  if (tail.length === 0) {
    if (existing !== undefined) {
      return false;
    }

    tree[head] = text;
    return true;
  }

  const child: Tree = typeof existing === "object" ? existing : {};
  if (typeof existing === "string") {
    return false;
  }

  tree[head] = child;
  return addPath({
    tree: child,
    path: tail,
    text
  });
}

/** The `key: value` entries of a tree, nested trees as one-line object literals */
function printEntries(tree: Tree) {
  return Object.entries(tree).map(([key, child]) => {
    const text: string = typeof child === "string" ? child : `{ ${printEntries(child).join(", ")} }`;
    return `${key}: ${text}`;
  });
}

const NEWLINE = "\n";
const COMMA = ",";

/** The whitespace before a property when it starts its line, else undefined */
function lineIndent({ text, offset }: { text: string; offset: number }) {
  const lineStart = text.lastIndexOf(NEWLINE, offset - 1) + 1;
  const before = text.slice(lineStart, offset);
  return /^[ \t]*$/u.test(before) ? before : undefined;
}

/** What joins two entries written beside a property: a new line at its indent when it starts its line */
function entrySeparator({ text, offset }: { text: string; offset: number }) {
  const indent = lineIndent({
    text,
    offset
  });
  return indent === undefined ? `${COMMA} ` : `${COMMA}${NEWLINE}${indent}`;
}

/** The offset just past the comma that follows a node, if only whitespace sits between them */
function commaAfter({ text, offset }: { text: string; offset: number }) {
  const match = /^\s*,/u.exec(text.slice(offset));
  return match ? offset + match[0].length : undefined;
}

/** The offset past the end of a property's line (its comma and newline), when nothing else is on that line */
function lineEndAfter({ text, offset }: { text: string; offset: number }) {
  const match = /^[ \t]*,?[ \t]*\r?\n/u.exec(text.slice(offset));
  return match ? offset + match[0].length : undefined;
}

/**
 * Removes one moved property: its whole line when it sits alone on one (and the comma before it when it was the
 * last property, so no trailing comma appears), else the comma that joined it to its neighbour
 */
function removeProperty({
  unit,
  property,
  previousKept,
  next
}: {
  unit: Unit;
  property: AstNode;
  previousKept: AstNode | undefined;
  next: AstNode | undefined;
}) {
  const { text } = unit;
  const indent = lineIndent({
    text,
    offset: property.start
  });
  const lineEnd = lineEndAfter({
    text,
    offset: property.end
  });
  if (indent !== undefined && lineEnd !== undefined) {
    unit.magic.remove(property.start - indent.length, lineEnd);
    const isLastWithoutComma =
      !next &&
      commaAfter({
        text,
        offset: property.end
      }) === undefined;
    const previousComma =
      isLastWithoutComma && previousKept
        ? commaAfter({
            text,
            offset: previousKept.end
          })
        : undefined;
    if (previousKept && previousComma !== undefined) {
      unit.magic.remove(previousKept.end, previousComma);
    }

    return;
  }

  if (next) {
    unit.magic.remove(property.start, next.start);
    return;
  }

  unit.magic.remove(previousKept?.end ?? property.start, property.end);
}

/**
 * Writes the options object's moved properties: the first one is overwritten in place by the new top-level
 * entries (so its separators and line stay), the others are removed with their separator and line
 */
function rewriteOptions({
  unit,
  object,
  moved,
  entries
}: {
  unit: Unit;
  object: AstNode;
  moved: readonly AstNode[];
  entries: readonly string[];
}) {
  const [first] = moved;
  const overwritten = entries.length > 0 ? first : undefined;
  const removed = new Set(moved.filter(property => property !== overwritten));
  const siblings = propertiesOf(object);
  for (const [index, property] of siblings.entries()) {
    if (!removed.has(property)) {
      continue;
    }

    removeProperty({
      unit,
      property,
      previousKept: siblings.slice(0, index).findLast(sibling => !removed.has(sibling)),
      next: siblings[index + 1]
    });
  }

  if (!overwritten) {
    return;
  }

  unit.magic.overwrite(
    overwritten.start,
    overwritten.end,
    entries.join(
      entrySeparator({
        text: unit.text,
        offset: overwritten.start
      })
    )
  );
}

/** Adds entries to an object literal that is not the options object, after its last property */
function appendEntries({ unit, object, entries }: { unit: Unit; object: AstNode; entries: readonly string[] }) {
  const last = propertiesOf(object).at(-1);
  if (!last) {
    unit.magic.appendLeft(object.start + 1, ` ${entries.join(`${COMMA} `)} `);
    return;
  }

  const separator = entrySeparator({
    text: unit.text,
    offset: last.start
  });
  unit.magic.appendLeft(last.end, `${separator}${entries.join(separator)}`);
}

/**
 * Moves the first object-literal argument's top-level keys to nested paths, by the table's `config.keyMoves`:
 * the nested object literals are created when absent and merged into when present; a target that exists, or a path
 * through a value that is not an object literal, is reported and the key stays
 * @example
 * moveConfigKeys({ unit, context, packageName: "vscode-svelte" });
 * console.log(unit.magic.toString());
 */
export function moveConfigKeys({
  unit,
  context,
  packageName
}: {
  unit: Unit;
  context: PassContext;
  packageName: string;
}) {
  const { keyMoves, define } = context.table.config;
  if (keyMoves.length === 0) {
    return;
  }

  const call = frameworkCalls({
    unit,
    packageName
  }).find(({ imported }) => imported === define)?.call;
  const [options] = call
    ? nodeList({
        node: call,
        field: "arguments"
      })
    : [];
  if (options?.type !== "ObjectExpression") {
    return;
  }

  const moved: AstNode[] = [];
  const additions = new Map<AstNode, Tree>();
  for (const { from, to } of keyMoves) {
    const property = propertyNamed({
      object: options,
      name: from
    });
    const value =
      property &&
      nodeField({
        node: property,
        field: "value"
      });
    if (!property || !value) {
      continue;
    }

    const { parent, rest, blocker } = descend({
      root: options,
      path: to.split(PATH_SEPARATOR)
    });
    const tree = additions.get(parent) ?? {};
    const [firstKey = ""] = rest;
    const isTargetTaken =
      rest.length === 1 &&
      propertyNamed({
        object: parent,
        name: firstKey
      }) !== undefined;
    const isFree =
      !blocker &&
      !isTargetTaken &&
      addPath({
        tree,
        path: rest,
        text: unit.text.slice(value.start, value.end)
      });
    if (!isFree) {
      context.report.add({
        unit,
        offset: property.start,
        what: `${from} cannot move to ${to}: the target exists or sits under a value that is not an object literal`,
        fix: `move ${from} to ${to} by hand`
      });
      continue;
    }

    additions.set(parent, tree);
    moved.push(property);
  }

  rewriteOptions({
    unit,
    object: options,
    moved,
    entries: printEntries(additions.get(options) ?? {})
  });
  for (const [parent, tree] of additions) {
    if (parent === options) {
      continue;
    }

    appendEntries({
      unit,
      object: parent,
      entries: printEntries(tree)
    });
  }
}
