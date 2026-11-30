import { z } from "zod";

import { onEnvironmentChange } from "#src/css/resolve/environment.js";
import { createStyler } from "#src/css/resolve/styler.js";
import { HOST_STATES } from "#src/css/selectors/parts.js";
import { onStylesheetsChange } from "#src/css/stylesheet/registry.js";
import type { NativeValue } from "#src/dom/native-value.js";
import { NO_ROOT, OpKind } from "#src/protocol/names/ops.js";
import type { Commit, Operation } from "#src/protocol/names/ops.js";
import { createTreeRenderer, NodeType } from "#src/renderer/tree.js";
import type { ElementNode, FragmentNode, TreeNode } from "#src/renderer/tree.js";

const IGNORED_ATTRIBUTES: ReadonlySet<string> = new Set(["class", "style"]);
// What a stylesheet's selectors and the element's own declarations read; a change of one styles the element again.
const STYLE_INPUTS: ReadonlySet<string> = new Set([
  "class",
  "style",
  "id",
  "isEnabled",
  "isSelected",
  "isIndeterminate",
  "selectedIndex",
  "value"
]);
const STYLE_ATTRIBUTE = "style";
const RESIZE_EVENT = "resize";
const STATE_EVENT = "state";
const TEXT_ATTRIBUTE = "text";
const resizeSchema = z.object({
  width: z.number(),
  height: z.number()
});
const stateSchema = z.object({ states: z.array(z.enum(HOST_STATES)) });
const jsonValueSchema = z.json();

/** A handler as the app wrote it; the host's payload is its one argument. */
type EventHandler = (payload: unknown) => void;

function isEventHandler(value: unknown): value is EventHandler {
  return typeof value === "function";
}

/** Where commits go, and how a flush is scheduled (a microtask by default, a manual trigger in a test). */
export interface OpsHostOptions {
  send(commit: Commit): void;
  schedule?(flush: () => void): void;
}

function sameIds({ left, right }: { left: readonly number[]; right: readonly number[] }) {
  const isSame = left.length === right.length && right.every((id, i) => id === left[i]);
  return isSame;
}

function textOf(children: readonly TreeNode<number>[]) {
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

function elementIdsOf(children: readonly TreeNode<number>[]) {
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
 * The platform side of the fake DOM for an IDE host: every element becomes a
 * numbered node, every change becomes an operation, and the operations of one
 * tick leave as one commit, which the host applies together on its UI thread.
 * Events come back through `dispatch`.
 *
 * @param options - Where commits go.
 * @returns The tree renderer to mount into, `dispatch` for events from the host, and the surfaces' bookkeeping.
 */
export function createOpsHost({ send, schedule = queueMicrotask }: OpsHostOptions) {
  let nextId = 0;
  let pending: Operation[] = [];
  let isScheduled = false;
  const sentChildren = new Map<number, readonly number[]>();
  const sentText = new Map<number, string>();
  const handlers = new Map<number, Map<string, Set<EventHandler>>>();
  const surfaces = new Map<FragmentNode<number>, string>();
  const dirtySurfaces = new Set<FragmentNode<number>>();
  const styler = createStyler({
    send({ element, wire }) {
      push(
        wire === null
          ? {
              op: OpKind.UNSET,
              id: element.native,
              name: STYLE_ATTRIBUTE
            }
          : {
              op: OpKind.SET,
              id: element.native,
              name: STYLE_ATTRIBUTE,
              value: wire
            }
      );
    },
    requestFlush: () => requestFlush(),
    isSurface: fragment => surfaces.has(fragment),
    onRoot: element => watchSize(element),
    onContainer: element => watchSize(element),
    onStatesWanted(element) {
      const id = element.native;
      const byEvent = handlers.get(id) ?? new Map<string, Set<EventHandler>>();
      handlers.set(id, byEvent);
      byEvent.set(
        STATE_EVENT,
        new Set([
          payload =>
            styler.setStates({
              id,
              states: stateSchema.parse(payload).states
            })
        ])
      );
      push({
        op: OpKind.LISTEN,
        id,
        event: STATE_EVENT
      });
    },
    onProblem: message => console.warn(`intellij-svelte: ${message}`)
  });
  onEnvironmentChange(() => styler.invalidateAll());
  onStylesheetsChange(() => styler.invalidateAll());

  // The host reports the size of a surface's root and of every container as its `resize` event; the styler
  // re-resolves what the size decides. A handler the app added to the same event stays.
  function watchSize(element: ElementNode<number>) {
    const id = element.native;
    const byEvent = handlers.get(id) ?? new Map<string, Set<EventHandler>>();
    handlers.set(id, byEvent);
    const listeners = byEvent.get(RESIZE_EVENT) ?? new Set<EventHandler>();
    byEvent.set(RESIZE_EVENT, listeners);
    listeners.add(payload =>
      styler.resize({
        id,
        size: resizeSchema.parse(payload)
      })
    );
    push({
      op: OpKind.LISTEN,
      id,
      event: RESIZE_EVENT
    });
  }

  function flush() {
    styler.flush();
    isScheduled = false;
    const ops = pending;
    pending = [];
    const roots = [...dirtySurfaces];
    dirtySurfaces.clear();
    const isEmpty = ops.length === 0 && roots.length === 0;
    if (isEmpty) {
      return;
    }

    const [first, ...others] = roots;
    function rootOf(fragment: FragmentNode<number>) {
      return {
        surface: surfaces.get(fragment) ?? "",
        id: elementIdsOf(fragment.children)[0] ?? NO_ROOT
      };
    }

    send({
      ops,
      ...(first && {
        root: rootOf(first)
      })
    });
    for (const fragment of others) {
      send({
        ops: [],
        root: rootOf(fragment)
      });
    }
  }

  function requestFlush() {
    if (isScheduled) {
      return;
    }

    isScheduled = true;
    schedule(flush);
  }

  function push(operation: Operation) {
    pending.push(operation);
    requestFlush();
  }

  function syncChildren(element: ElementNode<number>) {
    const id = element.native;
    const text = textOf(element.children);
    const hasTextChanged = (sentText.get(id) ?? "") !== text;
    if (hasTextChanged) {
      sentText.set(id, text);
      push({
        op: OpKind.SET,
        id,
        name: TEXT_ATTRIBUTE,
        value: text
      });
    }

    const children = elementIdsOf(element.children);
    const hasChildrenChanged = !sameIds({
      left: sentChildren.get(id) ?? [],
      right: children
    });
    if (hasChildrenChanged) {
      sentChildren.set(id, children);
      push({
        op: OpKind.CHILDREN,
        id,
        children
      });
    }
  }

  function forget(node: TreeNode<number>) {
    const isElement = node.type === NodeType.ELEMENT;
    if (!isElement) {
      return;
    }

    for (const child of node.children) {
      forget(child);
    }

    sentChildren.delete(node.native);
    sentText.delete(node.native);
    styler.forget(node.native);
    handlers.delete(node.native);
    push({
      op: OpKind.DISPOSE,
      id: node.native
    });
  }

  const renderer = createTreeRenderer<number>({
    create(tag) {
      const id = nextId;
      nextId += 1;
      push({
        op: OpKind.CREATE,
        id,
        tag
      });
      return id;
    },
    setAttribute(element, name, value: NativeValue) {
      if (STYLE_INPUTS.has(name)) {
        styler.invalidate(element);
      }

      const isIgnored = IGNORED_ATTRIBUTES.has(name);
      const parsed = jsonValueSchema.safeParse(value);
      if (isIgnored || !parsed.success) {
        return;
      }

      push({
        op: OpKind.SET,
        id: element.native,
        name,
        value: parsed.data
      });
    },
    removeAttribute(element, name) {
      if (STYLE_INPUTS.has(name)) {
        styler.invalidate(element);
      }

      if (IGNORED_ATTRIBUTES.has(name)) {
        return;
      }

      push({
        op: OpKind.UNSET,
        id: element.native,
        name
      });
    },
    childrenChanged(element) {
      syncChildren(element);
      styler.invalidateNew(element.children);
      styler.invalidateStructure(element);
    },
    fragmentChanged(fragment) {
      const isSurface = surfaces.has(fragment);
      if (isSurface) {
        styler.invalidateNew(fragment.children);
        dirtySurfaces.add(fragment);
        requestFlush();
      }
    },
    removed: forget,
    listen(element, event, handler) {
      if (!isEventHandler(handler)) {
        return null;
      }

      const id = element.native;
      const byEvent = handlers.get(id) ?? new Map<string, Set<EventHandler>>();
      handlers.set(id, byEvent);
      const set = byEvent.get(event) ?? new Set<EventHandler>();
      byEvent.set(event, set);
      const isFirst = set.size === 0;
      set.add(handler);

      if (isFirst) {
        push({
          op: OpKind.LISTEN,
          id,
          event
        });
      }

      return () => {
        set.delete(handler);
        const isLast = set.size === 0;
        if (isLast) {
          push({
            op: OpKind.UNLISTEN,
            id,
            event
          });
        }
      };
    }
  });

  return {
    renderer,
    flush,
    /** Calls what the app listens with for an event the host raised; returns whether anything listened. */
    dispatch({ id, name, payload }: { id: number; name: string; payload: unknown }) {
      const listeners = handlers.get(id)?.get(name);
      for (const handler of listeners ?? []) {
        handler(payload);
      }

      return (listeners?.size ?? 0) > 0;
    },
    /** Marks a fragment as the content of a surface, so its root travels with the next commit. */
    bindSurface({ fragment, surface }: { fragment: FragmentNode<number>; surface: string }) {
      surfaces.set(fragment, surface);
      dirtySurfaces.add(fragment);
      requestFlush();
    },
    unbindSurface(fragment: FragmentNode<number>) {
      surfaces.delete(fragment);
      dirtySurfaces.delete(fragment);
    }
  };
}
