import { inspect } from "node:util";

import type { ThreadDirective } from "#src/bridge/types.js";
import { ideLink, IdeNotConnectedError } from "#src/ide/connection.js";
import { BridgeMessageType } from "#src/protocol/areas/platform/bridge.js";

const INTERNALS = Symbol("intellij-svelte.handle");
const RELEASE_DELAY_MS = 20;

/** Makes a method call on a handle; `call.ts` says how, so this file never imports it. */
export type HandleInvoker = (parameters: {
  handle: object;
  data: HandleData;
  member: string;
  args: unknown[];
}) => Promise<unknown>;

/** What a handle is: the number the host knows the object by, its class, and how its method calls are made. */
export interface HandleData {
  readonly id: number;
  readonly className: string;
  readonly thread?: ThreadDirective;
  /** Properties the host sent with the object, read without a call. */
  readonly facts?: Readonly<Record<string, unknown>>;
}

const pendingRelease = new Set<number>();
let isReleaseScheduled = false;
const registry = new FinalizationRegistry<number>(id => queueRelease(id));

function queueRelease(id: number) {
  pendingRelease.add(id);

  if (isReleaseScheduled) {
    return;
  }

  isReleaseScheduled = true;
  setTimeout(flushReleases, RELEASE_DELAY_MS).unref();
}

function flushReleases() {
  isReleaseScheduled = false;
  const handles = [...pendingRelease];
  pendingRelease.clear();
  try {
    ideLink().notify(BridgeMessageType.BRIDGE_RELEASE, { handles });
  } catch (error) {
    // A plugin that stopped has no session left to release into; the host let go of everything itself.
    if (!(error instanceof IdeNotConnectedError)) {
      throw error;
    }
  }
}

function describe({ id, className }: HandleData) {
  return `[JavaObject ${className} #${id}]`;
}

/** The data of a handle, or nothing when the value is not one. */
export function handleData(value: unknown) {
  const isObject = typeof value === "object" && value !== null;
  return isObject ? (value as { [INTERNALS]?: HandleData })[INTERNALS] : undefined;
}

/**
 * Makes the object a handle stands for callable: every property is a method that calls the same-named Java method.
 * The handle lets go of the Java object when it is garbage collected, or at once through `bridge.release`.
 *
 * @param options - `data`: the number and class the host gave, and the thread its calls default to; `invoke`: how a
 * method call on the handle is made.
 * @returns The handle, typed by the caller.
 */
export function createHandle({ data, invoke }: { data: HandleData; invoke: HandleInvoker }) {
  const handle = new Proxy(Object.create(null) as object, {
    get(_target, property) {
      if (property === INTERNALS) {
        return data;
      }

      if (property === Symbol.dispose) {
        return () => releaseHandle(handle);
      }

      const isDescription = property === inspect.custom || property === Symbol.toPrimitive;
      if (isDescription) {
        return () => describe(data);
      }

      const isFact = typeof property === "string" && data.facts !== undefined && Object.hasOwn(data.facts, property);
      if (isFact) {
        return data.facts?.[property];
      }

      // `then` stays undefined so that awaiting a handle gives the handle, not a hang.
      const isMember = typeof property === "string" && property !== "then" && property !== "toJSON";
      return isMember
        ? (...args: unknown[]) =>
            invoke({
              handle,
              data,
              member: property,
              args
            })
        : undefined;
    }
  });
  registry.register(handle, data.id, handle);
  return handle;
}

/**
 * Lets go of a Java object now instead of when the handle is collected; calls on the handle after this fail.
 *
 * @example
 * const files = await manager.getOpenFiles();
 * releaseHandle(files[0]);
 *
 * @param handle - A handle the bridge returned.
 */
export function releaseHandle(handle: unknown) {
  const data = handleData(handle);
  if (!data) {
    return;
  }

  registry.unregister(handle as object);
  queueRelease(data.id);
}
