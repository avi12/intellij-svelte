import { type Adoption, type ElementShape, pairElements, shapesUnder } from "#src/renderer/adopt.js";
import { wrapSurfaceMounts } from "#src/renderer/surface-mount.js";
import { NodeType } from "#src/renderer/tree.js";
import type { TreeNode } from "#src/renderer/tree.js";
import { STATE_KEY } from "#src/vite/runtime-patch.js";

import { copyOf, isCompatible, isSameData, withAddedKeys } from "./values.ts";

// Svelte replaces a component by destroying it and drawing the new one. This keeps, through that, what the user
// changed: every instance under the redrawn one registers its state by declaration name, and the instance drawn in
// its place (same file, same position among its siblings) starts from the values that differ from their initial ones.
// The same holds when the whole plugin starts again: the component mounted for a surface takes what the one before left.

/** What the patched hot wrapper lends from Svelte's runtime. */
interface Runtime {
  context(): object | null;
  above(context: object): object | null;
  teardown(callback: () => void): void;
  untrack<T>(callback: () => T): T;
}

interface Cell {
  /** The value the script left, copied, so a mutation of the value does not move it. */
  initial: unknown;
  readonly read: () => unknown;
  readonly write: (next: unknown) => void;
}

interface Instance {
  readonly file: string;
  readonly anchor: TreeNode<unknown>;
  readonly cells: Map<string, Cell>;
  readonly children: Set<Instance>;
  /** The redraw that made it, and what is left for its children to take. */
  readonly redraw: number;
  readonly remaining: Kept[];
  /** The surface it was mounted for, for the component at the top of one. */
  readonly surface: string | undefined;
}

/** A value the user changed, and the one the script had left. */
interface Change {
  current: unknown;
  initial: unknown;
}

/** What an instance leaves for the one drawn in its place. */
interface Kept {
  readonly file: string;
  readonly values: ReadonlyMap<string, Change>;
  readonly children: readonly Kept[];
}

/** What one hot wrapper holds from draw to draw. */
interface Held {
  instance?: Instance;
  kept?: Kept | undefined;
  before?: readonly ElementShape[] | undefined;
}

// Where a node is in its tree, as the index at each level from the top.
function positionOf(node: TreeNode<unknown>) {
  const path: number[] = [];
  let current = node;
  while (current.parent) {
    const { parent } = current;
    path.unshift(parent.children.indexOf(current));

    const isTop = parent.type !== NodeType.ELEMENT;
    if (isTop) {
      break;
    }

    current = parent;
  }

  return path;
}

function comparePositions({ left, right }: { left: Instance; right: Instance }) {
  const first = positionOf(left.anchor);
  const second = positionOf(right.anchor);
  const differs = first.findIndex((index, depth) => index !== second[depth]);
  return differs === -1 ? first.length - second.length : (first[differs] ?? 0) - (second[differs] ?? 0);
}

function keptOf({ instance, runtime }: { instance: Instance; runtime: Runtime }) {
  const values = new Map<string, Change>();
  for (const [name, { initial, read }] of instance.cells) {
    const current = runtime.untrack(read);
    const copy = copyOf(current);
    const isChanged = !isSameData({
      left: current,
      right: initial
    });
    if (copy && isChanged) {
      values.set(name, {
        current: copy.value,
        initial
      });
    }
  }

  const children = [...instance.children].sort((left, right) =>
    comparePositions({
      left,
      right
    })
  );
  const kept: Kept = {
    file: instance.file,
    values,
    children: children.map(child =>
      keptOf({
        instance: child,
        runtime
      })
    )
  };
  return kept;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

// A proxy the component never reassigns takes the kept data into itself.
function fill({ target, data }: { target: unknown; data: unknown }) {
  const isBothLists = Array.isArray(target) && Array.isArray(data);
  if (isBothLists) {
    target.splice(0, target.length, ...data);
    return;
  }

  const isBothRecords = isRecord(target) && isRecord(data);
  if (!isBothRecords) {
    return;
  }

  for (const name of Object.keys(target).filter(name => !(name in data))) {
    delete target[name];
  }

  Object.assign(target, data);
}

// What compiled components call: they name their state, then take what was kept once their script has run, so a value
// the script itself sets up is the initial one, and is not added to twice.
function stateOf({ instance, kept, runtime }: { instance: Instance; kept: Kept | undefined; runtime: Runtime }) {
  function cell({ name, read, write }: { name: string; read: () => unknown; write?: (next: unknown) => void }) {
    function fillInPlace(data: unknown) {
      fill({
        target: read(),
        data
      });
    }

    instance.cells.set(name, {
      initial: undefined,
      read,
      write: write ?? fillInPlace
    });
  }

  return {
    cell,
    /** A `$bindable` prop no parent passes holds the component's own state. */
    prop({ name, props, accessor }: { name: string; props: object; accessor: (value?: unknown) => unknown }) {
      if (!(name in props)) {
        cell({
          name,
          read: () => accessor(),
          write: accessor
        });
      }
    },
    restore() {
      runtime.untrack(() => {
        for (const [name, state] of instance.cells) {
          const initial = state.read();
          const copy = copyOf(initial);
          // A function or a class instance is this version's own
          if (!copy) {
            instance.cells.delete(name);
            continue;
          }

          state.initial = copy.value;
          const left = kept?.values.get(name);
          const isRestored =
            left &&
            isCompatible({
              kept: left.current,
              initial
            });
          if (isRestored) {
            state.write(
              withAddedKeys({
                kept: left.current,
                before: left.initial,
                after: copy.value
              })
            );
          }
        }
      });
    }
  };
}

/**
 * Installs what compiled development components and Svelte's patched hot wrapper call to keep state through a redraw.
 *
 * @param adopt - Takes the elements of a redraw that stand for old ones, so their widgets are kept.
 * @returns `keepSurfaces`, to call before the whole plugin stops: the next mount of each surface starts from it.
 * @example
 *   const { keepSurfaces } = installStateKeeping(adopt);
 */
export function installStateKeeping(adopt: (adoptions: readonly Adoption[]) => void) {
  const instances = new WeakMap<object, Instance>();
  let runtime: Runtime | null = null;
  let pending: Held | null = null;
  let depth = 0;
  let redraw = 0;
  /** The component at the top of each surface, and what those of a stopped run left. */
  const surfaces = new Map<string, Instance>();
  const stopped = new Map<string, Kept>();
  let mountingFor: string | undefined;

  // The state meant for the instance being made: the wrapper's own, or its place under a parent just redrawn.
  function take({
    file,
    parent,
    surface
  }: {
    file: string;
    parent: Instance | undefined;
    surface: string | undefined;
  }) {
    const left = surface === undefined ? undefined : stopped.get(surface);
    const isLeftForIt = surface !== undefined && left?.file === file;
    if (isLeftForIt) {
      stopped.delete(surface);
      return left;
    }

    const own = pending?.kept?.file === file ? pending.kept : undefined;
    if (own) {
      return own;
    }

    const isRedrawn = depth > 0 && parent?.redraw === redraw;
    const index = isRedrawn ? parent.remaining.findIndex(kept => kept.file === file) : -1;
    return index === -1 ? undefined : parent?.remaining.splice(index, 1)[0];
  }

  const hooks = {
    attach(lent: Runtime) {
      runtime = lent;
      return hooks;
    },
    instance({ file, anchor }: { file: string; anchor: TreeNode<unknown> }) {
      const context = runtime?.context();
      if (!runtime || !context) {
        return undefined;
      }

      let above = runtime.above(context);
      while (above && !instances.has(above)) {
        above = runtime.above(above);
      }

      const parent = above ? instances.get(above) : undefined;
      // A redraw of the component at the top of a surface stays that surface's
      const surface = parent ? undefined : (pending?.instance?.surface ?? mountingFor);
      const kept = take({
        file,
        parent,
        surface
      });
      const instance: Instance = {
        file,
        anchor,
        cells: new Map(),
        children: new Set(),
        redraw: depth > 0 ? redraw : 0,
        remaining: [...(kept?.children ?? [])],
        surface
      };
      if (pending) {
        pending.instance = instance;
        pending = null;
      }

      instances.set(context, instance);
      parent?.children.add(instance);

      if (surface !== undefined) {
        surfaces.set(surface, instance);
      }

      runtime.teardown(() => {
        parent?.children.delete(instance);

        if (surface !== undefined && surfaces.get(surface) === instance) {
          surfaces.delete(surface);
        }
      });
      return stateOf({
        instance,
        kept,
        runtime
      });
    },
    /** Before the wrapper destroys what it drew. */
    // The wrapper calls these with Svelte's own two arguments
    leaving(held: Held, { parent }: TreeNode<unknown>) {
      held.before = parent ? shapesUnder(parent) : undefined;
      held.kept =
        held.instance && runtime
          ? keptOf({
              instance: held.instance,
              runtime
            })
          : undefined;
    },
    /** Runs the wrapper's component. */
    draw<T>(held: Held, run: () => T) {
      const outer = pending;
      pending = held;
      redraw += depth === 0 ? 1 : 0;
      depth += 1;
      try {
        return run();
      } finally {
        depth -= 1;
        pending = outer;
      }
    },
    /** After the wrapper drew again. */
    drawn(held: Held, { parent }: TreeNode<unknown>) {
      if (held.before && parent) {
        adopt(
          pairElements({
            before: held.before,
            after: shapesUnder(parent)
          })
        );
      }

      held.before = undefined;
      held.kept = undefined;
    }
  };
  Object.assign(globalThis, { [Symbol.for(STATE_KEY)]: hooks });
  wrapSurfaceMounts(({ surface, mount }) => {
    const outer = mountingFor;
    mountingFor = surface;

    try {
      // As one redraw, so the children take their places under it
      return hooks.draw({}, mount);
    } finally {
      mountingFor = outer;
    }
  });
  return {
    keepSurfaces() {
      if (!runtime) {
        return;
      }

      for (const [surface, instance] of surfaces) {
        stopped.set(
          surface,
          keptOf({
            instance,
            runtime
          })
        );
      }
    }
  };
}
