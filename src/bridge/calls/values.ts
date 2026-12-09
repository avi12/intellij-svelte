import { ValueTag } from "#src/protocol/areas/platform/bridge.js";
import type { BridgeValue } from "#src/protocol/areas/platform/bridge.js";

import { handleData } from "./handles.ts";
import type { HandleData } from "./handles.ts";
import { callbackValue } from "./implement.ts";

const PENDING_INDEX = Symbol("intellij-svelte.pending");

/** What a result of an earlier call of the batch is on the wire: its position. */
export function pendingIndex(value: unknown) {
  const isObject = (typeof value === "object" || typeof value === "function") && value !== null;
  return isObject ? (value as { [PENDING_INDEX]?: number })[PENDING_INDEX] : undefined;
}

/** The key under which a recorded result carries its position, for `batch.ts` to put on its proxies. */
export const PENDING_KEY = PENDING_INDEX;

/** An error for a value that cannot cross: a function, a symbol, a number that is not finite. */
export class BridgeValueError extends TypeError {
  override readonly name: string = "BridgeValueError";
}

/**
 * A value for the wire: handles and results of earlier calls of a batch as references, a `Map` as its entries,
 * arrays and plain objects element by element.
 *
 * @param value - What a call is given.
 * @returns The JSON that stands for it.
 */
export function encodeValue(value: unknown): BridgeValue {
  const index = pendingIndex(value);
  if (index !== undefined) {
    return { [ValueTag.REF]: index };
  }

  const data = handleData(value);
  if (data) {
    return { [ValueTag.HANDLE]: data.id };
  }

  return callbackValue(value) ?? encodePlain(value);
}

function encodePlain(value: unknown): BridgeValue {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "string" || typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    return encodeNumber(value);
  }

  if (typeof value === "bigint") {
    return encodeNumber(Number(value));
  }

  if (Array.isArray(value)) {
    return value.map(encodeValue);
  }

  if (value instanceof Map) {
    return { [ValueTag.MAP]: [...value].map(([key, item]) => [encodeValue(key), encodeValue(item)]) };
  }

  if (typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, encodeValue(item)]));
  }

  throw new BridgeValueError(
    `a ${typeof value} cannot be sent to the IDE: use bridge.implement for an interface the call takes (bridge.subscribe for a message topic), and plain data for the rest`
  );
}

function encodeNumber(value: number) {
  if (!Number.isFinite(value)) {
    throw new BridgeValueError(`${value} cannot be sent to the IDE: JSON has no NaN or infinity`);
  }

  return value;
}

function isTagged({ value, tag }: { value: object; tag: string }) {
  return tag in value;
}

/**
 * A value from the wire: objects of the host become handles, enums their constant's name, maps `Map`s, lists arrays.
 *
 * @param options - `value`: what a call answered with; `makeHandle`: makes the object a handle stands for.
 * @returns The value for the plugin.
 */
export function decodeValue({
  value,
  makeHandle
}: {
  value: BridgeValue;
  makeHandle: (data: HandleData) => unknown;
}): unknown {
  if (Array.isArray(value)) {
    return value.map(item =>
      decodeValue({
        value: item,
        makeHandle
      })
    );
  }

  if (typeof value !== "object" || value === null) {
    return value;
  }

  if (
    isTagged({
      value,
      tag: ValueTag.HANDLE
    })
  ) {
    const { [ValueTag.HANDLE]: id, [ValueTag.CLASS]: className, ...facts } = value;
    return makeHandle({
      id: id as number,
      className: String(className),
      ...(Object.keys(facts).length > 0 && {
        facts
      })
    });
  }

  if (
    isTagged({
      value,
      tag: ValueTag.ENUM
    })
  ) {
    return value[ValueTag.ENUM];
  }

  if (
    isTagged({
      value,
      tag: ValueTag.MAP
    })
  ) {
    const entries = value[ValueTag.MAP] as BridgeValue[][];
    return new Map(
      entries.map(([key, item]) => [
        decodeValue({
          value: key ?? null,
          makeHandle
        }),
        decodeValue({
          value: item ?? null,
          makeHandle
        })
      ])
    );
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      decodeValue({
        value: item,
        makeHandle
      })
    ])
  );
}
