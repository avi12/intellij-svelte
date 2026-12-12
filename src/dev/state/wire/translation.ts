import { OpKind } from "#src/protocol/names/ops.js";
import type { Operation } from "#src/protocol/names/ops.js";
import type { Adoption } from "#src/renderer/adopt.js";

import type { HostMirror } from "./mirror.ts";

// A redrawn component, or a plugin that started again, has new elements, while the host should keep the widgets of
// the old ones. The plugin goes on with its own ids; this translates them, and sends a kept widget only what differs
// from what it has.

/** The id no element has, for what the host says of a widget the running plugin does not know. */
const NOBODY = Number.MAX_SAFE_INTEGER;

/** What a redrawn element said about itself in the commit that adopts its widget. */
interface Said {
  readonly attributes: Set<string>;
  readonly events: Set<string>;
  hasChildren: boolean;
}

function isSameList({ left, right }: { left: readonly number[]; right: readonly number[] }) {
  return left.length === right.length && right.every((id, i) => id === left[i]);
}

/** Translates between the running plugin's element ids and the host's widget ids, over what `mirror` says it holds. */
export function createTranslation(mirror: HostMirror) {
  const { widgets, reports } = mirror;
  const hostIds = new Map<number, number>();
  const appIds = new Map<number, number>();
  const retired = new Set<number>();
  const adopting = new Map<number, Said>();
  /** Where the host ids of this run's own elements start: above every widget a run before left. */
  let base = 0;

  function hostOf(id: number) {
    return hostIds.get(id) ?? id + base;
  }

  function appOf(host: number) {
    return appIds.get(host) ?? (host >= base ? host - base : NOBODY);
  }

  /** Has the element `fresh` take over the widget `host`, in the commit translated next. */
  function claim({ fresh, host }: { fresh: number; host: number }) {
    if (!widgets.has(host)) {
      return;
    }

    hostIds.set(fresh, host);
    appIds.set(host, fresh);
    adopting.set(host, {
      attributes: new Set(),
      events: new Set(),
      hasChildren: false
    });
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
          tag: operation.tag,
          attributes: new Map(),
          events: new Set(),
          children: []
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
        // Taking out a widget to put it back takes its focus and selection, so unchanged children are not sent
        const isKnown =
          widget !== undefined &&
          isSameList({
            left: widget.children,
            right: children
          });
        if (said) {
          said.hasChildren = true;
        }

        if (widget) {
          widget.children = children;
        }

        return isKnown
          ? null
          : {
              ...operation,
              id,
              children
            };
      }

      case OpKind.DISPOSE: {
        widgets.delete(id);
        reports.delete(id);
        appIds.delete(id);
        hostIds.delete(operation.id);
        return forwarded;
      }
    }
  }

  // A redraw empties a parent before it fills it again, and builds a text up piece by piece: the host hears only
  // where each ends up, or a widget it keeps would lose what the user selected in it.
  function settled(ops: readonly Operation[]) {
    const later = new Set<string>();
    return ops
      .toReversed()
      .filter(operation => {
        const isChildren = operation.op === OpKind.CHILDREN;
        const isKeptValue = operation.op === OpKind.SET && adopting.has(hostOf(operation.id));
        if (!isChildren && !isKeptValue) {
          return true;
        }

        const key = JSON.stringify([operation.id, isKeptValue ? operation.name : null]);
        const isSuperseded = later.has(key);
        later.add(key);
        return !isSuperseded;
      })
      .toReversed();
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

      const hasLostChildren = !said.hasChildren && widget.children.length > 0;
      if (hasLostChildren) {
        widget.children = [];
        operations.push({
          op: OpKind.CHILDREN,
          id,
          children: []
        });
      }
    }

    return operations;
  }

  return {
    hostOf,
    appOf,
    claim,
    get base() {
      return base;
    },
    /** Takes the pairs of a redraw within one run, whose old elements are gone for good. */
    adopt(adoptions: readonly Adoption[]) {
      for (const { fresh, old } of adoptions) {
        const host = hostOf(old);
        if (!widgets.has(host)) {
          continue;
        }

        retired.add(old);
        hostIds.delete(old);
        claim({
          fresh,
          host
        });
      }
    },
    /** The operations of one commit as the host must hear them. */
    operations(ops: readonly Operation[]) {
      const translated = settled(ops).flatMap(operation => translate(operation) ?? []);
      const rest = leftovers();
      adopting.clear();
      return [...translated, ...rest];
    },
    /** A new run numbers its elements from the start: they go above the widgets that are there. */
    restart() {
      base = widgets.size === 0 ? 0 : Math.max(...widgets.keys()) + 1;
      hostIds.clear();
      appIds.clear();
      retired.clear();
      adopting.clear();
    }
  };
}

/** The translation between a run's element ids and the host's widget ids. */
export type Translation = ReturnType<typeof createTranslation>;
