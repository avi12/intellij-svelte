// The styles of one ops host, resolved by the Rust engine in the runtime addon. The renderer's changes are
// buffered and cross into the addon once per flush; the engine's state is a cache of the DOM, so a swapped
// addon is rebuilt from a snapshot of it.

import { hostReport, isDarkScheme, onEnvironmentChange } from "#src/css/resolve/environment.js";
import type { HostState } from "#src/css/selectors/parts.js";
import { onStylesheetsChange, stylesheetSources } from "#src/css/stylesheet/registry.js";
import type { StylesheetSource } from "#src/css/stylesheet/registry.js";
import { flushSchema } from "#src/native-addon/exports.js";
import type { StyleEngine } from "#src/native-addon/exports.js";
import { onAddonSwap, runtimeAddon } from "#src/native-addon/index.js";
import type { Operation } from "#src/protocol/names/ops.js";

/** A size the host reported, in CSS pixels. */
interface BoxSize {
  readonly width: number;
  readonly height: number;
}

/** A change of the tree as the engine reads it: the host's operations, and which elements a surface shows. */
export type EngineOperation =
  | Operation
  | {
      op: "surface";
      surface: string;
      children: number[];
    };

/** Where the engine's answers go and where its input comes from. */
export interface EngineStylerOptions {
  /** Hands the host an element's new `style` object; `null` takes it back. */
  send: (options: { id: number; wire: unknown }) => void;

  /** Asks for a flush, because something changed. */
  requestFlush: () => void;

  /** The tree as it stands, as the operations that build it from nothing. */
  snapshot: () => EngineOperation[];
  onStatesWanted: (id: number) => void;
  onSizeWanted: (id: number) => void;
  onProblem: (message: string) => void;
}

/**
 * Keeps an engine up to date with the tree, the stylesheets and the environment.
 *
 * @returns What the ops host calls: `push` a change, `flush` before each commit.
 * @example
 *   const styler = createEngineStyler({ send, requestFlush, snapshot, onStatesWanted, onSizeWanted, onProblem });
 */
export function createEngineStyler({
  send,
  requestFlush,
  snapshot,
  onStatesWanted,
  onSizeWanted,
  onProblem
}: EngineStylerOptions) {
  let engine: StyleEngine | undefined;
  let pending: EngineOperation[] = [];
  const sheets = new Map<string, StylesheetSource>();
  const sizes = new Map<number, BoxSize>();
  const states = new Map<number, readonly HostState[]>();
  const styled = new Set<number>();

  function syncSheets(target: StyleEngine) {
    const current = stylesheetSources();
    for (const file of sheets.keys()) {
      if (!current.has(file)) {
        sheets.delete(file);
        target.removeStylesheet(file);
      }
    }

    for (const [file, source] of current) {
      if (sheets.get(file) !== source) {
        sheets.set(file, source);
        target.setStylesheet(file, source.css, source.scope);
      }
    }
  }

  function syncEnvironment(target: StyleEngine) {
    target.setDark(isDarkScheme());
    const report = hostReport();
    if (report) {
      target.setEnvironment(JSON.stringify(report));
    }
  }

  function current() {
    if (!engine) {
      engine = new (runtimeAddon().StyleEngine)();
      syncEnvironment(engine);
      syncSheets(engine);
    }

    return engine;
  }

  function applyPending(target: StyleEngine) {
    if (pending.length > 0) {
      target.apply(JSON.stringify(pending));
      pending = [];
    }
  }

  function deliver(target: StyleEngine) {
    const result = flushSchema.parse(target.flush());
    for (const { id, style } of result.styles) {
      const wire: unknown = style === undefined ? null : JSON.parse(style);
      if (wire === null) {
        styled.delete(id);
      } else {
        styled.add(id);
      }

      send({
        id,
        wire
      });
    }

    for (const id of result.statesWanted) {
      onStatesWanted(id);
    }

    for (const id of result.sizesWanted) {
      onSizeWanted(id);
    }

    for (const problem of result.problems) {
      onProblem(problem);
    }

    return new Set(result.styles.map(change => change.id));
  }

  // The new engine learns the tree first, since sizes and states only count for elements it has styled.
  function rebuild() {
    engine = undefined;
    sheets.clear();
    pending = [];
    const target = current();
    target.apply(JSON.stringify(snapshot()));
    const before = [...styled];
    const restyled = deliver(target);
    for (const [id, size] of sizes) {
      target.resize(id, size.width, size.height);
    }

    for (const [id, active] of states) {
      target.setStates(id, JSON.stringify(active));
    }

    const resized = deliver(target);
    for (const id of before) {
      const isStillStyled = restyled.has(id) || resized.has(id);
      if (!isStillStyled) {
        styled.delete(id);
        send({
          id,
          wire: null
        });
      }
    }

    requestFlush();
  }

  onEnvironmentChange(() => {
    if (engine) {
      syncEnvironment(engine);
      requestFlush();
    }
  });
  onStylesheetsChange(() => {
    if (engine) {
      applyPending(engine);
      syncSheets(engine);
      requestFlush();
    }
  });
  onAddonSwap(() => {
    if (engine) {
      rebuild();
    }
  });

  return {
    push(operation: EngineOperation) {
      pending.push(operation);

      if (operation.op === "dispose") {
        sizes.delete(operation.id);
        states.delete(operation.id);
        styled.delete(operation.id);
      }

      requestFlush();
    },
    setStates({ id, states: active }: { id: number; states: readonly HostState[] }) {
      states.set(id, active);
      const target = current();
      applyPending(target);
      target.setStates(id, JSON.stringify(active));
      requestFlush();
    },
    resize({ id, size }: { id: number; size: BoxSize }) {
      sizes.set(id, size);
      const target = current();
      applyPending(target);
      target.resize(id, size.width, size.height);
      requestFlush();
    },
    flush() {
      const isIdle = !engine && pending.length === 0;
      if (isIdle) {
        return;
      }

      const target = current();
      applyPending(target);
      deliver(target);
    }
  };
}
