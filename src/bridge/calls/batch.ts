import { CLASS_META, pickDescriptor } from "#src/bridge/typed/class-meta.js";
import type { ClassMeta } from "#src/bridge/typed/class-meta.js";
import type { CallOptions, CallSpec, PendingOf, Recorded, Resolved } from "#src/bridge/types.js";
import { ideLink } from "#src/ide/connection.js";
import { BridgeMessageType } from "#src/protocol/areas/platform/bridge.js";

import { decodeResult, wireCall } from "./call.ts";
import { invocationField } from "./invocation.ts";
import { PENDING_KEY, pendingIndex } from "./values.ts";

type Recording = CallSpec[];
type ThreadOption = Pick<CallOptions, "thread">;

/** What a batch's recording function is given: it records calls instead of making them, and chains them. */
export interface BatchBuilder {
  /** The statics of a generated class, as calls to record: `batch(b => b(FileEditorManager).getInstance(project))`. */
  <Statics extends object>(statics: Statics, options?: ThreadOption): Recorded<Statics>;
  /** The methods of a handle, as calls to record. */
  of<Handle extends object>(handle: Handle, options?: ThreadOption): Recorded<Handle>;
  /** Any call, by name, as a result later calls may use; `Value` says what it answers, to type the calls on it. */
  call<Value = unknown>(spec: CallSpec): PendingOf<Value>;
  /** The open project, as a result later calls may use. */
  project(): PendingOf<unknown>;
  /** The application, as a result later calls may use. */
  application(): PendingOf<unknown>;
}

function isMember(property: string | symbol): property is string {
  return typeof property === "string" && property !== "then" && property !== "toJSON";
}

function threadOf(options: ThreadOption | undefined) {
  return options?.thread === undefined ? {} : { thread: options.thread };
}

function record({ recording, spec }: { recording: Recording; spec: CallSpec }) {
  recording.push(spec);
  return pending({
    recording,
    index: recording.length - 1
  });
}

function methodsOf({ recording, target, options }: { recording: Recording; target: unknown; options?: ThreadOption }) {
  return new Proxy(
    {},
    {
      get: (_target, property) =>
        isMember(property)
          ? (...args: unknown[]) =>
              record({
                recording,
                spec: {
                  kind: "method",
                  target,
                  member: property,
                  args,
                  ...threadOf(options)
                }
              })
          : undefined
    }
  );
}

function pending({ recording, index }: { recording: Recording; index: number }): object {
  const self: object = new Proxy(
    {},
    {
      get(_target, property) {
        if (property === PENDING_KEY) {
          return index;
        }

        return isMember(property)
          ? (...args: unknown[]) =>
              record({
                recording,
                spec: {
                  kind: "method",
                  target: self,
                  member: property,
                  args
                }
              })
          : undefined;
      }
    }
  );
  return self;
}

function staticsOf({ recording, statics, options }: { recording: Recording; statics: object; options?: ThreadOption }) {
  const meta = (statics as { [CLASS_META]?: ClassMeta })[CLASS_META];
  if (!meta) {
    throw new TypeError("batch records the statics of a class from intellij-svelte/bridge/types, and of nothing else");
  }

  return new Proxy(
    {},
    {
      get: (_target, property) =>
        isMember(property)
          ? (...args: unknown[]) => {
              const descriptor = pickDescriptor({
                descriptors: meta.descriptors[property],
                argumentCount: args.length
              });
              const shared = {
                args,
                ...(descriptor !== undefined && {
                  descriptor
                }),
                ...threadOf(options)
              };
              const isConstructor = property === "new";
              return record({
                recording,
                spec: isConstructor
                  ? {
                      kind: "new",
                      class: meta.className,
                      ...shared
                    }
                  : {
                      kind: "static",
                      class: meta.className,
                      member: property,
                      ...shared
                    }
              });
            }
          : undefined
    }
  );
}

function indicesIn(shape: unknown): number[] {
  const index = pendingIndex(shape);
  if (index !== undefined) {
    return [index];
  }

  const isContainer = typeof shape === "object" && shape !== null;
  return isContainer ? Object.values(shape).flatMap(indicesIn) : [];
}

function materialize({ shape, values }: { shape: unknown; values: readonly unknown[] }): unknown {
  const index = pendingIndex(shape);
  if (index !== undefined) {
    return values[index];
  }

  if (Array.isArray(shape)) {
    return shape.map(item =>
      materialize({
        shape: item,
        values
      })
    );
  }

  const isContainer = typeof shape === "object" && shape !== null;
  return isContainer
    ? Object.fromEntries(
        Object.entries(shape).map(([key, item]) => [
          key,
          materialize({
            shape: item,
            values
          })
        ])
      )
    : shape;
}

function createBuilder(recording: Recording) {
  function root(member: "project" | "application") {
    return record({
      recording,
      spec: {
        kind: "root",
        member
      }
    });
  }

  return Object.assign(
    (statics: object, options?: ThreadOption) =>
      staticsOf({
        recording,
        statics,
        ...(options !== undefined && {
          options
        })
      }),
    {
      of: (handle: object, options?: ThreadOption) =>
        methodsOf({
          recording,
          target: handle,
          ...(options !== undefined && {
            options
          })
        }),
      call: (spec: CallSpec) =>
        record({
          recording,
          spec
        }),
      project: () => root("project"),
      application: () => root("application")
    }
  );
}

/**
 * Makes several calls in one round trip. The function records calls, each on a result of an earlier one if it likes,
 * and returns what it wants back (a result, an array or an object of results); only those cross back, and the
 * intermediate objects never leave the IDE.
 *
 * @example
 * const [name, files] = await bridge.batch(b => {
 *   const manager = b(FileEditorManager).getInstance(b.project());
 *   return [b.project().getName(), manager.getOpenFiles()];
 * });
 *
 * @param recording - Records the calls; it runs at once and must not await.
 * @param options - A signal that cancels the whole batch.
 * @returns What the recording returned, with each result replaced by its value.
 */
export async function batch<Shape>(
  recording: (builder: BatchBuilder) => Shape,
  options: Pick<CallOptions, "signal"> = {}
) {
  const calls: Recording = [];
  const shape = recording(createBuilder(calls) as BatchBuilder);
  if (calls.length === 0) {
    return shape as Resolved<Shape>;
  }

  const kept = new Set(indicesIn(shape));
  const answer = await ideLink().sendMessage(
    BridgeMessageType.BRIDGE_BATCH,
    {
      ...invocationField(),
      calls: calls.map((spec, index) =>
        wireCall({
          spec,
          isKept: kept.has(index)
        })
      )
    },
    {
      signal: options.signal,
      // Handles nobody takes are collected, which lets go of the objects in the IDE
      onLateAnswer({ values }) {
        for (const value of values) {
          decodeResult(value);
        }
      }
    }
  );
  return materialize({
    shape,
    values: answer.values.map(decodeResult)
  }) as Resolved<Shape>;
}
