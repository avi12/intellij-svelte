import type { TreeNode } from "./props/collection.ts";

/**
 * Every node of a tree and all below it, parents first: the nodes a tree draws a cell for, since a closed node is
 * drawn as soon as the user opens it.
 *
 * @param nodes - The top-level nodes.
 * @returns Every node, once.
 */
export function flattenTree(nodes: readonly TreeNode[]) {
  const all: TreeNode[] = [];
  const pending = [...nodes].reverse();
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    all.push(node);
    pending.push(...[...(node.children ?? [])].reverse());
  }

  return all;
}

/** A node as it travels: only the members the host reads, and none that is undefined (JSON has no such value). */
export interface WireTreeNode {
  id: string;
  label?: string;
  isExpanded?: boolean;
  children: WireTreeNode[];
}

/**
 * The nodes of a tree as the host reads them.
 *
 * @param nodes - The top-level nodes.
 * @returns The same tree, with no member left undefined.
 */
export function wireTree(nodes: readonly TreeNode[]): WireTreeNode[] {
  return nodes.map(({ id, label, isExpanded, children }) => ({
    id,
    ...(label === undefined ? {} : { label }),
    ...(isExpanded === undefined ? {} : { isExpanded }),
    children: wireTree(children ?? [])
  }));
}
