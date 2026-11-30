import type { HostState } from "#src/css/selectors/parts.js";
import { setHostStates } from "#src/css/selectors/states.js";
import { stylesheets, usesHostStates, usesRelationalSelectors } from "#src/css/stylesheet/registry.js";
import type { WireStyle } from "#src/css/values/properties.js";
import { NodeType } from "#src/dom/dom.js";
import type { ElementNode, FragmentNode, TreeNode } from "#src/dom/dom.js";

import { computeStyle } from "./cascade.ts";
import type { BoxSize, ComputedStyle } from "./cascade.ts";
import { hostFeatures, isDarkScheme } from "./environment.ts";
import { UNKNOWN_SIZE } from "./environment.ts";

type Element = ElementNode<number>;

/** What the styler needs of the tree it styles. */
export interface StylerOptions {
  /** Hands the host an element's new `style` object; `null` takes it back. */
  send(options: { element: Element; wire: WireStyle | null }): void;

  /** Asks for a flush, because something was invalidated. */
  requestFlush(): void;

  /** Whether a fragment is the content of a surface the host shows. */
  isSurface(fragment: FragmentNode<number>): boolean;

  /** A rule depends on a state only the host knows, and this element was styled: its `state` events are wanted. */
  onStatesWanted(element: Element): void;

  /** A root element was styled for the first time: its size is wanted. */
  onRoot(element: Element): void;

  /** An element that declares `container-type` was styled for the first time: its size is wanted. */
  onContainer(element: Element): void;
  onProblem(message: string): void;
}

function topOf(element: Element) {
  let top = element;
  while (top.parentElement) {
    top = top.parentElement;
  }

  return top;
}

/**
 * Resolves the stylesheets for the tree's elements, and tells the host only what changed. An element is styled
 * again when its class, id, `style` or enablement changed, when it is first put in a surface, and, all of them,
 * when a stylesheet, the theme or a surface's size changes; its descendants follow it.
 *
 * @param options - Where results go and how the tree is read.
 * @returns What the tree's renderer calls.
 */
export function createStyler({
  send,
  requestFlush,
  isSurface,
  onRoot,
  onContainer,
  onStatesWanted,
  onProblem
}: StylerOptions) {
  const dirty = new Set<Element>();
  const known = new Map<number, Element>();
  const computed = new Map<number, ComputedStyle>();
  const sent = new Map<number, string>();
  const sizes = new Map<number, BoxSize>();
  const watched = new Set<number>();
  const containers = new Set<number>();
  const reported = new Set<string>();

  function report(message: string) {
    if (!reported.has(message)) {
      reported.add(message);
      onProblem(message);
    }
  }

  function environmentOf(element: Element) {
    const size = sizes.get(topOf(element).native);
    return {
      ...hostFeatures(),
      isDark: isDarkScheme(),
      width: size?.width ?? UNKNOWN_SIZE,
      height: size?.height ?? UNKNOWN_SIZE
    };
  }

  function resolve({ element, parent }: { element: Element; parent: ComputedStyle | null }) {
    const result = computeStyle({
      element,
      parent,
      sheets: stylesheets(),
      environment: environmentOf(element),
      containerId: element.native,
      containerSize: id => sizes.get(id),
      onProblem: report
    });
    computed.set(element.native, result);
    return result;
  }

  // The style an element's parent resolved to; the ancestors not resolved yet are resolved first, from the top.
  function ensure(element: Element) {
    const chain: Element[] = [];
    let current: Element | null = element;
    while (current && !computed.has(current.native)) {
      chain.push(current);
      current = current.parentElement;
    }

    let result = current ? (computed.get(current.native) ?? null) : null;
    for (const pending of chain.reverse()) {
      result = resolve({
        element: pending,
        parent: result
      });
    }

    return result;
  }

  function restyle(element: Element) {
    const isNew = !known.has(element.native);
    known.set(element.native, element);

    const shouldWatch = !watched.has(element.native) && usesHostStates();
    if (shouldWatch) {
      watched.add(element.native);
      onStatesWanted(element);
    }

    const { parentElement } = element;
    const { wire, containers: ownContainers } = resolve({
      element,
      parent: parentElement ? ensure(parentElement) : null
    });
    const isNewContainer = ownContainers[0]?.id === element.native && !containers.has(element.native);
    if (isNewContainer) {
      containers.add(element.native);
      onContainer(element);
    }

    const key = JSON.stringify(wire);
    const hasChanged = (sent.get(element.native) ?? "{}") !== key;
    if (hasChanged) {
      sent.set(element.native, key);
      send({
        element,
        wire: Object.keys(wire).length === 0 ? null : wire
      });
    }

    if (isNew && !element.parentElement) {
      onRoot(element);
    }

    for (const child of element.children) {
      if (child.type === NodeType.ELEMENT) {
        restyle(child);
      }
    }
  }

  function hasDirtyAncestor(element: Element) {
    for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) {
      if (dirty.has(ancestor)) {
        return true;
      }
    }

    return false;
  }

  function isInSurface(element: Element) {
    const { parent } = topOf(element);
    return parent !== null && parent.type === NodeType.FRAGMENT && isSurface(parent);
  }

  // A `:has()` rule can change what an ancestor matches when any element below it changes, so the tree is styled again.
  function invalidate(element: Element) {
    dirty.add(usesRelationalSelectors() ? topOf(element) : element);
    requestFlush();
  }

  function invalidateAll() {
    for (const element of known.values()) {
      invalidate(element);
    }
  }

  return {
    invalidate,
    /** Styles the elements among `nodes` that were never styled: they were just put in a parent. */
    invalidateNew(nodes: readonly TreeNode<number>[]) {
      for (const node of nodes) {
        if (node.type !== NodeType.ELEMENT) {
          continue;
        }

        const isNew = !known.has(node.native);
        if (isNew) {
          invalidate(node);
        }
      }
    },
    invalidateAll,
    /** An element's children changed: a `:has()` rule may match differently. */
    invalidateStructure(element: Element) {
      if (usesRelationalSelectors()) {
        invalidate(element);
      }
    },
    /** Records the states the host reports for an element and styles it again, so its `:hover` rules apply. */
    setStates({ id, states }: { id: number; states: readonly HostState[] }) {
      const element = known.get(id);
      if (element) {
        setHostStates({
          element,
          active: new Set(states)
        });
        invalidate(element);
      }
    },
    /**
     * Records the size of a surface's root or a container and styles it again, so its `@media (width)` and its
     * descendants' `@container` rules apply; the same size again changes nothing.
     */
    resize({ id, size }: { id: number; size: BoxSize }) {
      const before = sizes.get(id);
      const isSame = before?.width === size.width && before.height === size.height;
      if (isSame) {
        return;
      }

      sizes.set(id, size);
      const root = known.get(id);
      if (root) {
        invalidate(root);
      }
    },
    /** Resolves every invalidated element that is in a surface; the others are styled when they get there. */
    flush() {
      const pending = [...dirty].filter(element => !hasDirtyAncestor(element));
      dirty.clear();
      for (const element of pending) {
        if (isInSurface(element)) {
          restyle(element);
        }
      }
    },
    forget(id: number) {
      known.delete(id);
      computed.delete(id);
      sent.delete(id);
      sizes.delete(id);
      watched.delete(id);
      containers.delete(id);
    }
  };
}
