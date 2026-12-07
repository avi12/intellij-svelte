import { NodeType } from "#src/renderer/tree.js";
import type { ElementNode, FragmentNode } from "#src/renderer/tree.js";

// Which new elements stand for which old ones when a development edit draws a component again, so the host can keep
// their native widgets, and with them what was typed, scrolled and selected.

/** A canvas keeps drawing state in the host that a new context does not know of, so it is made again. */
const NEVER_ADOPTED: ReadonlySet<string> = new Set(["canvas"]);

/** An element as it was at one moment. */
export interface ElementShape {
  readonly id: number;
  readonly tag: string;
  readonly attributes: ReadonlyMap<string, unknown>;
  readonly children: readonly ElementShape[];
}

/** One new element and the old one it takes the place of. */
export interface Adoption {
  readonly fresh: number;
  readonly old: number;
}

/**
 * The elements under a node of the tree, as they are now.
 *
 * @param parent - An element or a fragment.
 * @returns One shape per child element, with its own below it.
 * @example
 *   const before = shapesUnder(fragment);
 */
export function shapesUnder<Native>(parent: ElementNode<Native> | FragmentNode<Native>) {
  const shapes: ElementShape[] = parent.children.flatMap(child => {
    // By its kind, not its class: the plugin's tree may be another copy of the module than the server's
    const isElement = child.type === NodeType.ELEMENT;
    if (!isElement || typeof child.native !== "number") {
      return [];
    }

    return [
      {
        id: child.native,
        tag: child.name,
        attributes: new Map(child.attributes),
        children: shapesUnder(child)
      }
    ];
  });
  return shapes;
}

function likeness({ old, fresh }: { old: ElementShape | undefined; fresh: ElementShape | undefined }) {
  const isCandidate = old !== undefined && old.tag === fresh?.tag && !NEVER_ADOPTED.has(old.tag);
  if (!isCandidate) {
    return 0;
  }

  const equal = [...fresh.attributes].filter(([name, value]) => old.attributes.get(name) === value);
  return 1 + equal.length;
}

// The order-keeping pairing of the highest total likeness, so an element added or removed does not shift the rest.
function align({ before, after }: { before: readonly ElementShape[]; after: readonly ElementShape[] }) {
  const best = Array.from({ length: before.length + 1 }, () => Array.from({ length: after.length + 1 }, () => 0));
  function totalAt({ i, j }: { i: number; j: number }) {
    return best[i]?.[j] ?? 0;
  }

  // What pairing these two and the best of what follows them is worth, or 0 when they cannot be paired
  function pairedAt({ i, j }: { i: number; j: number }) {
    const score = likeness({
      old: before[i],
      fresh: after[j]
    });
    return score > 0
      ? score +
          totalAt({
            i: i + 1,
            j: j + 1
          })
      : 0;
  }

  for (let i = before.length - 1; i >= 0; i -= 1) {
    for (let j = after.length - 1; j >= 0; j -= 1) {
      const row = best[i];
      if (row) {
        row[j] = Math.max(
          totalAt({
            i: i + 1,
            j
          }),
          totalAt({
            i,
            j: j + 1
          }),
          pairedAt({
            i,
            j
          })
        );
      }
    }
  }

  const pairs: [ElementShape, ElementShape][] = [];
  let i = 0;
  let j = 0;
  while (i < before.length && j < after.length) {
    const old = before[i];
    const fresh = after[j];
    const total = totalAt({
      i,
      j
    });
    const isPair =
      total > 0 &&
      total ===
        pairedAt({
          i,
          j
        });
    const isOldLeft =
      total ===
      totalAt({
        i: i + 1,
        j
      });
    if (isPair && old && fresh) {
      pairs.push([old, fresh]);
      i += 1;
      j += 1;
    } else if (isOldLeft) {
      i += 1;
    } else {
      j += 1;
    }
  }

  return pairs;
}

/**
 * Pairs the elements a redraw removed with those it added, by tag, attributes and order.
 *
 * @param options - The shapes under the same parent before and after.
 * @returns The adoptions, parents before their children.
 * @example
 *   pairElements({ before, after: shapesUnder(fragment) });
 */
export function pairElements({ before, after }: { before: readonly ElementShape[]; after: readonly ElementShape[] }) {
  const previous = new Set(before.map(({ id }) => id));
  const present = new Set(after.map(({ id }) => id));
  const adoptions: Adoption[] = align({
    before: before.filter(({ id }) => !present.has(id)),
    after: after.filter(({ id }) => !previous.has(id))
  }).flatMap(([old, fresh]) => [
    {
      fresh: fresh.id,
      old: old.id
    },
    ...pairElements({
      before: old.children,
      after: fresh.children
    })
  ]);
  return adoptions;
}
