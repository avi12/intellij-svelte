// Reads of the tree that the ops host and the engine's snapshot share

import { z } from "zod";

import { OpKind } from "#src/protocol/names/ops.js";
import type { EngineOperation } from "#src/renderer/engine-styler.js";
import type { TextBoxes } from "#src/renderer/text-boxes.js";
import { NodeType } from "#src/renderer/tree.js";
import type { FragmentNode, TreeNode } from "#src/renderer/tree.js";

/** The attribute values that can cross to the host and the engine. */
export const jsonValueSchema = z.json();

/**
 * The text of an element's own text nodes; blank text counts as none.
 *
 * @example
 *   const text = textOf(element.children);
 */
export function textOf(children: readonly TreeNode<number>[]) {
  let text = "";
  for (const child of children) {
    const isText = child.type === NodeType.TEXT;
    if (isText) {
      text += child.value;
    }
  }

  const isBlank = text.trim().length === 0;
  return isBlank ? "" : text;
}

/**
 * The native ids of the elements among some nodes, in order.
 *
 * @example
 *   const children = elementIdsOf(element.children);
 */
export function elementIdsOf(children: readonly TreeNode<number>[]) {
  const ids: number[] = [];
  for (const child of children) {
    const isElement = child.type === NodeType.ELEMENT;
    if (isElement) {
      ids.push(child.native);
    }
  }

  return ids;
}

/**
 * Tells the engine which elements a surface shows.
 *
 * @example
 *   styler.push(surfaceOperation({ fragment, surface }));
 */
export function surfaceOperation({ fragment, surface }: { fragment: FragmentNode<number>; surface: string }) {
  const operation: EngineOperation = {
    op: "surface",
    surface,
    children: elementIdsOf(fragment.children)
  };
  return operation;
}

/**
 * A surface's tree as the operations that build it: what a swapped addon learns it from.
 *
 * @example
 *   const operations = snapshotOf({ fragment, surface, textBoxes });
 */
export function snapshotOf({
  fragment,
  surface,
  textBoxes
}: {
  fragment: FragmentNode<number>;
  surface: string;
  textBoxes: TextBoxes;
}) {
  const operations: EngineOperation[] = [];
  const queue: TreeNode<number>[] = [...fragment.children];
  for (const node of queue) {
    if (node.type !== NodeType.ELEMENT) {
      continue;
    }

    const id = node.native;
    operations.push({
      op: OpKind.CREATE,
      id,
      tag: node.name
    });
    for (const [name, value] of node.attributes) {
      const json = jsonValueSchema.safeParse(value);
      if (json.success) {
        operations.push({
          op: OpKind.SET,
          id,
          name,
          value: json.data
        });
      }
    }

    operations.push(...textBoxes.snapshotOf(id));
    queue.push(...node.children);
  }

  for (const node of queue) {
    if (node.type === NodeType.ELEMENT) {
      operations.push({
        op: OpKind.CHILDREN,
        id: node.native,
        children: textBoxes.childIdsOf(node.native)
      });
    }
  }

  operations.push(
    surfaceOperation({
      fragment,
      surface
    })
  );
  return operations;
}
