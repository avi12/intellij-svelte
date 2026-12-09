// The reflective bridge: any class of the IDE, called from Node. `intellij-svelte/bridge/types` has the generated
// classes this is typed by.

import { batch } from "./calls/batch.ts";
import { call, decodeResult, makeHandle } from "./calls/call.ts";
import { handleData, releaseHandle } from "./calls/handles.ts";
import { createCallback, type Implementation, releaseCallback } from "./calls/implement.ts";
import { encodeValue } from "./calls/values.ts";
import { subscribe } from "./subscribe.ts";
import type { CallOptions, JavaObject } from "./types.ts";

export { BridgeValueError } from "./calls/values.ts";
export { currentApplication, currentProject } from "./roots.ts";
export { javaClass } from "./typed/java-class.ts";
export type { BatchBuilder } from "./calls/batch.ts";
export type { Implementation } from "./calls/implement.ts";
export type { CallOptions, CallSpec, JavaObject, Pending, Topic } from "./types.ts";
export { ThreadDirective } from "#src/protocol/areas/platform/bridge.js";

/**
 * Whether a value is a handle: a Java object that stays in the IDE.
 *
 * @example
 * const [file] = await manager.getOpenFiles();
 * if (isJavaObject(file)) console.error(javaClassName(file));
 *
 * @param value - Anything.
 * @returns Whether it is a handle the bridge made.
 */
export function isJavaObject(value: unknown): value is JavaObject {
  return handleData(value) !== undefined;
}

/**
 * The Java class of a handle's object, as the IDE reported it: the object's own class, which may be an
 * implementation behind the interface its type says.
 *
 * @example
 * console.error(javaClassName(project)); // com.intellij.openapi.project.impl.ProjectImpl
 *
 * @param handle - A handle the bridge returned.
 * @returns The class's full name, or nothing when the value is not a handle.
 */
export function javaClassName(handle: unknown) {
  return handleData(handle)?.className;
}

/**
 * The same handle, with its calls on a thread of your choosing, so a handle can be passed to code that does not
 * know the thread it needs.
 *
 * @example
 * const document = bridge.on(await editor.getDocument(), "readAction");
 * const text = await document.getText();
 *
 * @param handle - A handle the bridge returned.
 * @param thread - The thread its method calls run on.
 * @returns A handle to the same Java object.
 */
function on<Handle extends object>(handle: Handle, thread: NonNullable<CallOptions["thread"]>) {
  const data = handleData(handle);
  if (!data) {
    throw new TypeError("bridge.on needs a handle the bridge returned");
  }

  return makeHandle({
    ...data,
    thread
  }) as Handle;
}

/**
 * Implements a Java interface in TypeScript, for any call that takes one: a Runnable, a Processor, a listener, a
 * Comparator. The IDE waits for your answer, and the bridge calls your method makes run on the thread that waits, with
 * its locks. A method that gets no answer in time (2 s on the UI thread, 30 s elsewhere) returns false, zero or null.
 *
 * @example
 * const names: string[] = [];
 * const collect = bridge.implement("com.intellij.util.Processor", async (file) => !!names.push(await file.getName()));
 * await FilenameIndex.processFilesByName("package.json", true, scope, collect);
 *
 * @param className - The interface's full name.
 * @param target - One function for an interface of one method, else an object of the methods by name.
 * @returns What to pass where the interface is expected; `bridge.release` lets go of it.
 */
function implement<ClassName extends string>(className: ClassName, target: Implementation) {
  return createCallback({
    className,
    target,
    codec: {
      decode: decodeResult,
      encode: encodeValue
    }
  });
}

function release(value: unknown) {
  releaseCallback(value);
  releaseHandle(value);
}

/**
 * The reflective bridge: call anything the IDE has, typed through `intellij-svelte/bridge/types`.
 *
 * @example
 * const project = await currentProject();
 * const manager = await FileEditorManager.getInstance(project);
 * const files = await manager.getOpenFiles();
 */
export const bridge = {
  call,
  batch,
  subscribe,
  on,
  implement,
  release
} as const;
