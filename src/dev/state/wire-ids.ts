import { requestFrameSchema } from "#src/messaging/frame.js";
import type { Frame, RequestFrame } from "#src/messaging/frame.js";
import { jsonSchema } from "#src/messaging/json.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { commitSchema, NO_ROOT, OpKind } from "#src/protocol/names/ops.js";
import type { Commit, Operation } from "#src/protocol/names/ops.js";
import type { Adoption } from "#src/renderer/adopt.js";
import type { Transport } from "#src/transport/transport.js";

// A redrawn component has new elements, while the host should keep the widgets of the old ones. The plugin goes on
// with its own ids; this translates them at the link, and sends a kept widget only what differs from what it has.

/** The messages besides commits and events that name an element. */
const NAMES_AN_ELEMENT: ReadonlySet<string> = new Set([MessageType.FOCUS_ELEMENT, MessageType.POST_WEB_VIEW_MESSAGE]);
const NO_CHILDREN = "[]";

/** What the host holds for one widget, as far as it was told. */
interface Widget {
  readonly attributes: Map<string, string>;
  readonly events: Set<string>;
  children: string;
}

/** What a redrawn element said about itself in the commit that adopts its widget. */
interface Said {
  readonly attributes: Set<string>;
  readonly events: Set<string>;
  hasChildren: boolean;
}

function renamed({ frame, nameOf }: { frame: RequestFrame; nameOf(id: number): number }) {
  const { data } = frame;
  const isObject = typeof data === "object" && data !== null && !Array.isArray(data);
  if (!isObject || typeof data["id"] !== "number") {
    return frame;
  }

  return {
    ...frame,
    data: {
      ...data,
      id: nameOf(data["id"])
    }
  };
}

function createTranslation() {
  const hostIds = new Map<number, number>();
  const appIds = new Map<number, number>();
  const retired = new Set<number>();
  const widgets = new Map<number, Widget>();
  const adopting = new Map<number, Said>();

  function hostOf(id: number) {
    return hostIds.get(id) ?? id;
  }

  function adopt(adoptions: readonly Adoption[]) {
    for (const { fresh, old } of adoptions) {
      const host = hostOf(old);
      if (!widgets.has(host)) {
        continue;
      }

      retired.add(old);
      hostIds.delete(old);
      hostIds.set(fresh, host);
      appIds.set(host, fresh);
      adopting.set(host, {
        attributes: new Set(),
        events: new Set(),
        hasChildren: false
      });
    }
  }

  // The operation as the host must hear it, or nothing when its widget already is that way.
  function translate(operation: Operation) {
    if (retired.has(operation.id)) {
      return null;
    }

    const id = hostOf(operation.id);
    const said = adopting.get(id);
    const widget = widgets.get(id);
    const forwarded = {
      ...operation,
      id
    };
    switch (operation.op) {
      case OpKind.CREATE: {
        if (said) {
          return null;
        }

        widgets.set(id, {
          attributes: new Map(),
          events: new Set(),
          children: NO_CHILDREN
        });
        return forwarded;
      }

      case OpKind.SET: {
        const value = JSON.stringify(operation.value);
        const isKnown = widget?.attributes.get(operation.name) === value;
        said?.attributes.add(operation.name);
        widget?.attributes.set(operation.name, value);
        return said && isKnown ? null : forwarded;
      }

      case OpKind.UNSET: {
        widget?.attributes.delete(operation.name);
        return forwarded;
      }

      case OpKind.LISTEN: {
        const isKnown = widget?.events.has(operation.event);
        said?.events.add(operation.event);
        widget?.events.add(operation.event);
        return said && isKnown ? null : forwarded;
      }

      case OpKind.UNLISTEN: {
        widget?.events.delete(operation.event);
        return forwarded;
      }

      case OpKind.CHILDREN: {
        const children = operation.children.map(hostOf);
        const value = JSON.stringify(children);
        const isKnown = widget?.children === value;
        if (said) {
          said.hasChildren = true;
        }

        if (widget) {
          widget.children = value;
        }

        return said && isKnown
          ? null
          : {
              ...operation,
              id,
              children
            };
      }

      case OpKind.DISPOSE: {
        widgets.delete(id);
        appIds.delete(id);
        hostIds.delete(operation.id);
        return forwarded;
      }
    }
  }

  // What a kept widget had that its new element never mentioned.
  function leftovers() {
    const operations: Operation[] = [];
    for (const [id, said] of adopting) {
      const widget = widgets.get(id);
      if (!widget) {
        continue;
      }

      for (const name of [...widget.attributes.keys()].filter(name => !said.attributes.has(name))) {
        widget.attributes.delete(name);
        operations.push({
          op: OpKind.UNSET,
          id,
          name
        });
      }

      for (const event of [...widget.events].filter(event => !said.events.has(event))) {
        widget.events.delete(event);
        operations.push({
          op: OpKind.UNLISTEN,
          id,
          event
        });
      }

      const hasLostChildren = !said.hasChildren && widget.children !== NO_CHILDREN;
      if (hasLostChildren) {
        widget.children = NO_CHILDREN;
        operations.push({
          op: OpKind.CHILDREN,
          id,
          children: []
        });
      }
    }

    return operations;
  }

  function commit({ ops, root }: Commit) {
    const translated = ops.flatMap(operation => translate(operation) ?? []);
    const rest = leftovers();
    adopting.clear();
    return {
      ops: [...translated, ...rest],
      ...(root && {
        root: {
          surface: root.surface,
          id: root.id === NO_ROOT ? root.id : hostOf(root.id)
        }
      })
    };
  }

  return {
    adopt,
    outgoing(frame: RequestFrame) {
      if (frame.type === MessageType.COMMIT) {
        return {
          ...frame,
          data: jsonSchema.parse(commit(commitSchema.parse(frame.data)))
        };
      }

      return NAMES_AN_ELEMENT.has(frame.type)
        ? renamed({
            frame,
            nameOf: hostOf
          })
        : frame;
    },
    incoming: (frame: RequestFrame) =>
      frame.type === MessageType.EVENT
        ? renamed({
            frame,
            nameOf: id => appIds.get(id) ?? id
          })
        : frame,
    reset() {
      hostIds.clear();
      appIds.clear();
      retired.clear();
      widgets.clear();
      adopting.clear();
    }
  };
}

/**
 * Wraps the development link so a redrawn component's elements can take over the widgets of the ones before.
 *
 * @param link - The link to the IDE.
 * @returns The link to run the plugin on, and `adopt`, which takes the pairs of a redraw before its commit is sent.
 * @example
 *   const { transport, adopt } = createAdoptingTransport(link);
 */
export function createAdoptingTransport(link: Transport<Frame>) {
  const translation = createTranslation();
  const transport: Transport<Frame> = {
    send(frame) {
      const request = requestFrameSchema.safeParse(frame);
      link.send(request.success ? translation.outgoing(request.data) : frame);
    },
    listen(listener) {
      // A new run numbers its elements from the start
      translation.reset();
      return link.listen({
        message(value) {
          const request = requestFrameSchema.safeParse(value);
          const translated = request.success ? translation.incoming(request.data) : undefined;
          // The frame as it came, unless an id in it was translated
          const isRenamed = translated !== request.data;
          listener.message(isRenamed ? jsonSchema.parse(translated) : value);
        },
        malformed: reason => listener.malformed(reason),
        closed: () => listener.closed()
      });
    }
  };
  return {
    transport,
    adopt: translation.adopt
  };
}
