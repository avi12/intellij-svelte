import type { AnyNode, Node } from "acorn";
import { z } from "zod";

// The little of an ESTree walk the class rewrite needs.

const nodeSchema = z.custom<AnyNode>(value => typeof value === "object" && value !== null && "type" in value);

/** The nodes right under `node`, in the order of its properties. */
function childrenOf(node: Node) {
  return Object.values(node).flatMap(value => {
    const values: unknown[] = Array.isArray(value) ? value : [value];
    return values.flatMap(each => {
      const child = nodeSchema.safeParse(each);
      return child.success ? [child.data] : [];
    });
  });
}

/**
 * `node` and every node under it that `isEntered` does not stop at.
 *
 * @example
 *   const supers = nodesOf({ node }).filter(({ type }) => type === "Super");
 */
export function nodesOf({ node, isEntered = () => true }: { node: AnyNode; isEntered?: (child: AnyNode) => boolean }) {
  const found = [node];
  // The list grows as it is walked, so every level is reached
  for (const each of found) {
    found.push(...childrenOf(each).filter(isEntered));
  }

  return found;
}
