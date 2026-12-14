// A Java interface implemented by TypeScript: the host makes an object of it whose methods ask this process.

import type { JavaObject } from "#src/bridge/types.js";
import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import { ValueTag } from "#src/protocol/areas/platform/bridge.js";
import type { BridgeCallback, BridgeValue } from "#src/protocol/areas/platform/bridge.js";
import { BridgeMessageType } from "#src/protocol/areas/platform/bridge.js";
import type { IdeLink } from "#src/protocol/link.js";

import { runInInvocation } from "./invocation.ts";

const CALLBACK = Symbol("intellij-svelte.callback");

type Method = (...args: never[]) => unknown;
/** What implements an interface: one function for an interface of one method, else the methods by name. */
export type Implementation = Method | Readonly<Record<string, Method>>;

/** How the answers cross: `call.ts` and `values.ts` say, so this file imports neither. */
export interface Codec {
  decode: (value: BridgeValue) => unknown;
  encode: (value: unknown) => BridgeValue;
}

interface Callback {
  readonly id: number;
  readonly className: string;
}

const targets = new Map<number, Implementation>();
const listening = new WeakSet<IdeLink>();
let lastCallbackId = 0;

async function answer({ data, codec }: { data: BridgeCallback; codec: Codec }) {
  const { callbackId, method, args, invocationId } = data;
  const target = targets.get(callbackId);
  const member = typeof target === "function" ? target : target?.[method];
  if (member === undefined) {
    return { value: null };
  }

  const values = args.map(codec.decode) as never[];
  const value = await runInInvocation({
    invocationId,
    run: () => member.apply(target, values)
  });
  return { value: codec.encode(value) };
}

/** What the wire carries for an object `implement` made, or nothing when the value is not one. */
export function callbackValue(value: unknown) {
  const isObject = typeof value === "object" && value !== null;
  const callback = isObject ? (value as { [CALLBACK]?: Callback })[CALLBACK] : undefined;
  if (callback === undefined) {
    return undefined;
  }

  const target = targets.get(callback.id);
  const methods = typeof target === "object" ? Object.keys(target) : undefined;
  const wire: BridgeValue = {
    [ValueTag.CALLBACK]: callback.id,
    [ValueTag.CLASS]: callback.className,
    ...(methods && {
      methods
    })
  };
  return wire;
}

/** Forgets an object `implement` made: the IDE's calls of it then get false, zero or null. */
export function releaseCallback(value: unknown) {
  const isObject = typeof value === "object" && value !== null;
  const callback = isObject ? (value as { [CALLBACK]?: Callback })[CALLBACK] : undefined;
  if (callback !== undefined) {
    targets.delete(callback.id);
  }
}

/** Makes the object that stands for `target` on the wire, and hears the host's calls of it. */
export function createCallback<ClassName extends string>({
  className,
  target,
  codec
}: {
  className: ClassName;
  target: Implementation;
  codec: Codec;
}) {
  const link = ideLink();
  if (!listening.has(link)) {
    listening.add(link);
    link.onMessage(BridgeMessageType.BRIDGE_CALLBACK, ({ data }) =>
      answer({
        data,
        codec
      })
    );
  }

  const id = lastCallbackId++;
  targets.set(id, target);
  holdUntilStop(() => targets.delete(id));
  const callback = {
    [CALLBACK]: {
      id,
      className
    }
  };
  return Object.freeze(callback) as JavaObject<ClassName>;
}
