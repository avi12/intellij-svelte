import { z } from "zod";

import { HOST_STATES } from "#src/css/selectors/parts.js";
import type { NativeValue } from "#src/dom/native-value.js";
import { NO_ROOT, OpKind } from "#src/protocol/names/ops.js";
import type { Commit, Operation } from "#src/protocol/names/ops.js";
import { createEngineStyler } from "#src/renderer/engine-styler.js";
import type { EngineOperation } from "#src/renderer/engine-styler.js";
import { createTreeRenderer, NodeType } from "#src/renderer/tree.js";
import type { ElementNode, FragmentNode, TreeNode } from "#src/renderer/tree.js";

const IGNORED_ATTRIBUTES: ReadonlySet<string> = new Set(["class", "style"]);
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
  const styler = createEngineStyler({
    send({ id, wire }) {
      push(
        wire === null
          ? {
              op: OpKind.UNSET,
              id,
              name: STYLE_ATTRIBUTE
            }
          : {
              op: OpKind.SET,
              id,
              name: STYLE_ATTRIBUTE,
              value: jsonValueSchema.parse(wire)
            }
      );
    },
    requestFlush: () => requestFlush(),
    snapshot: () =>
      [...surfaces].flatMap(([fragment, surface]) =>
        snapshotOf({
          fragment,
          surface
        })
      ),
    onSizeWanted: id => watchSize(id),
    onStatesWanted(id) {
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

  function surfaceOperation({ fragment, surface }: { fragment: FragmentNode<number>; surface: string }) {
    const operation: EngineOperation = {
      op: "surface",
      surface,
      children: elementIdsOf(fragment.children)
    };
    return operation;
  }

  // A surface's tree as the operations that build it: what a swapped addon learns it from.
  function snapshotOf({ fragment, surface }: { fragment: FragmentNode<number>; surface: string }) {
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

      queue.push(...node.children);
    }

    for (const node of queue) {
      if (node.type === NodeType.ELEMENT) {
        operations.push({
          op: OpKind.CHILDREN,
          id: node.native,
          children: elementIdsOf(node.children)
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

  // The host reports the size of a surface's root and of every container as its `resize` event; the styler
  // re-resolves what the size decides. A handler the app added to the same event stays.
  function watchSize(id: number) {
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
    handlers.delete(node.native);
    styler.push({
      op: OpKind.DISPOSE,
      id: node.native
    });
    push({
      op: OpKind.DISPOSE,
      id: node.native
    });
  }

  const renderer = createTreeRenderer<number>({
    create(tag) {
      const id = nextId;
      nextId += 1;
      const operation = {
        op: OpKind.CREATE,
        id,
        tag
      };
      push(operation);
      styler.push(operation);
      return id;
    },
    setAttribute(element, name, value: NativeValue) {
      const parsed = jsonValueSchema.safeParse(value);
      if (!parsed.success) {
        return;
      }

      const operation = {
        op: OpKind.SET,
        id: element.native,
        name,
        value: parsed.data
      };
      styler.push(operation);

      if (!IGNORED_ATTRIBUTES.has(name)) {
        push(operation);
      }
    },
    removeAttribute(element, name) {
      const operation = {
        op: OpKind.UNSET,
        id: element.native,
        name
      };
      styler.push(operation);

      if (!IGNORED_ATTRIBUTES.has(name)) {
        push(operation);
      }
    },
    childrenChanged(element) {
      syncChildren(element);
      styler.push({
        op: OpKind.CHILDREN,
        id: element.native,
        children: elementIdsOf(element.children)
      });
    },
    fragmentChanged(fragment) {
      const surface = surfaces.get(fragment);
      if (surface !== undefined) {
        styler.push(
          surfaceOperation({
            fragment,
            surface
          })
        );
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
      styler.push(
        surfaceOperation({
          fragment,
          surface
        })
      );
      dirtySurfaces.add(fragment);
      requestFlush();
    },
    unbindSurface(fragment: FragmentNode<number>) {
      const surface = surfaces.get(fragment);
      if (surface !== undefined) {
        styler.push({
          op: "surface",
          surface,
          children: []
        });
      }

      surfaces.delete(fragment);
      dirtySurfaces.delete(fragment);
    }
  };
}
