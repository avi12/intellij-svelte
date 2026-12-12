import { isEmbedSurface } from "#src/protocol/areas/editor/embeds.js";
import { NO_ROOT, OpKind } from "#src/protocol/names/ops.js";
import type { Commit, Operation } from "#src/protocol/names/ops.js";
import { pairElements } from "#src/renderer/adopt.js";

import { type HostMirror, idsIn, shapeOf, type Widget } from "./mirror.ts";
import type { Translation } from "./translation.ts";

// While a new run draws what the one before showed, its commits are held, so the old widgets stay on screen as they
// are. Once the new run has drawn a surface, its elements are paired with the old widgets, and only the difference
// goes to the host, in one commit. A run that never draws changes nothing.

/** How long surfaces that have drawn wait for those that have not. */
const HOLD_LIMIT_MS = 10_000;

/** The elements the held operations create, as far as pairing them needs. */
function drawnBy(ops: readonly Operation[]) {
  const drawn = new Map<number, Widget>();
  for (const operation of ops) {
    const widget = drawn.get(operation.id);
    if (operation.op === OpKind.CREATE) {
      drawn.set(operation.id, {
        tag: operation.tag,
        attributes: new Map(),
        events: new Set(),
        children: []
      });
    } else if (operation.op === OpKind.SET) {
      widget?.attributes.set(operation.name, JSON.stringify(operation.value));
    } else if (operation.op === OpKind.CHILDREN && widget) {
      widget.children = operation.children;
    }
  }

  return drawn;
}

/**
 * Holds a new run's commits until it has drawn every surface that waits for it.
 *
 * @param options - What the host holds, the id translation, and what sends the commits and hears which widgets were
 *   kept.
 * @example
 *   const handover = createHandover({ mirror, translation, onDrawn });
 */
export function createHandover({
  mirror,
  translation,
  onDrawn
}: {
  mirror: HostMirror;
  translation: Translation;
  onDrawn(options: { commits: readonly Commit[]; kept: readonly number[] }): void;
}) {
  const waiting = new Set<string>();
  let held: Operation[] = [];
  /** The root each surface was last given, by the host's name of the surface and the run's id of the element. */
  const drawnRoots = new Map<string, number>();
  let timer: NodeJS.Timeout | undefined;

  function isDrawn(surface: string) {
    return (drawnRoots.get(surface) ?? NO_ROOT) !== NO_ROOT;
  }

  function clear() {
    clearTimeout(timer);
    timer = undefined;
    waiting.clear();
    drawnRoots.clear();
    held = [];
  }

  // Pairs what was drawn for a surface with its old widgets; what has no new element is disposed
  function reconcile({ surface, drawn }: { surface: string; drawn: ReadonlyMap<number, Widget> }) {
    const old = shapeOf({
      widgets: mirror.widgets,
      id: mirror.roots.get(surface) ?? NO_ROOT,
      offset: 0
    });
    const fresh = shapeOf({
      widgets: drawn,
      id: drawnRoots.get(surface) ?? NO_ROOT,
      offset: translation.base
    });
    if (!old || !fresh) {
      return {
        kept: [],
        stale: []
      };
    }

    const adoptions = pairElements({
      before: [old],
      after: [fresh]
    });
    for (const adoption of adoptions) {
      translation.claim({
        fresh: adoption.fresh - translation.base,
        host: adoption.old
      });
    }

    const kept = adoptions.map(adoption => adoption.old);
    const isKept = new Set(kept);
    return {
      kept,
      stale: idsIn(old).filter(id => !isKept.has(id))
    };
  }

  function finish() {
    const drawn = drawnBy(held);
    const results = [...waiting].filter(isDrawn).map(surface =>
      reconcile({
        surface,
        drawn
      })
    );
    const ops = translation.operations(held);
    for (const id of results.flatMap(({ stale }) => stale)) {
      mirror.widgets.delete(id);
      mirror.reports.delete(id);
      ops.push({
        op: OpKind.DISPOSE,
        id
      });
    }

    const roots = [...drawnRoots].map(([surface, id]) => ({
      surface,
      id: id === NO_ROOT ? id : translation.hostOf(id)
    }));
    for (const { surface, id } of roots) {
      mirror.roots.set(surface, id);
    }

    clear();
    const [first, ...others] = roots;
    onDrawn({
      commits: [
        {
          ops,
          ...(first && {
            root: first
          })
        },
        ...others.map(root => ({
          ops: [],
          root
        }))
      ],
      kept: results.flatMap(({ kept }) => kept)
    });
  }

  function hasWidgets(surface: string) {
    return mirror.widgets.has(mirror.roots.get(surface) ?? NO_ROOT);
  }

  return {
    get isHolding() {
      return waiting.size > 0;
    },
    /** Starts over for a new run, which must draw every tool window the host shows. */
    begin() {
      clear();
      for (const surface of mirror.roots.keys()) {
        const isShownToolWindow = !isEmbedSurface(surface) && hasWidgets(surface);
        if (isShownToolWindow) {
          waiting.add(surface);
        }
      }
    },
    /** Waits for the run to draw one more surface, an embed it has taken over. */
    expect(surface: string) {
      if (hasWidgets(surface)) {
        waiting.add(surface);
      }
    },
    /** Forgets a surface the host closed: nothing will draw it. */
    forget(surface: string) {
      const wasWaiting = waiting.delete(surface);
      const isLast = wasWaiting && waiting.size === 0;
      if (isLast) {
        finish();
      }
    },
    /** Takes one commit of the run, with its surface named as the host knows it. */
    hold({ ops, root }: Commit) {
      held.push(...ops);

      if (root) {
        drawnRoots.set(root.surface, root.id);
      }

      const surfaces = [...waiting];
      if (surfaces.every(isDrawn)) {
        finish();
      } else if (surfaces.some(isDrawn)) {
        timer ??= setTimeout(finish, HOLD_LIMIT_MS).unref();
      }
    },
    clear
  };
}
