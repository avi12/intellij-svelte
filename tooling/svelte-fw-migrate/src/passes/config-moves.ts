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

/** The `key: value` list of a tree, nested trees as object literals */
function printEntries(tree: Tree) {
  return Object.entries(tree)
    .map(([key, child]) => {
      const text: string = typeof child === "string" ? child : `{ ${printEntries(child)} }`;
      return `${key}: ${text}`;
    })
    .join(", ");
}

/** Removes the moved properties of the options object, with the comma that joined each to its neighbour */
function removeProperties({ unit, object, moved }: { unit: Unit; object: AstNode; moved: ReadonlySet<AstNode> }) {
  const siblings = propertiesOf(object);
  const lastKept = siblings.findLast(property => !moved.has(property));
  for (const [index, property] of siblings.entries()) {
    const next = siblings[index + 1];
    if (!moved.has(property)) {
      continue;
    }

    if (next) {
      unit.magic.remove(property.start, next.start);
      continue;
    }

    unit.magic.remove(lastKept?.end ?? property.start, property.end);
  }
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

  const removed = new Set(moved);
  removeProperties({
    unit,
    object: options,
    moved: removed
  });
  for (const [parent, tree] of additions) {
    const kept = propertiesOf(parent).filter(property => !removed.has(property));
    const last = kept.at(-1);
    const written = printEntries(tree);
    if (last) {
      unit.magic.appendLeft(last.end, `, ${written}`);
      continue;
    }

    unit.magic.appendLeft(parent.start + 1, ` ${written} `);
  }
}
