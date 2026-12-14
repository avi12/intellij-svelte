import type { CallSpec } from "#src/bridge/types.js";
import { ideLink } from "#src/ide/connection.js";
import type { BridgeValue } from "#src/protocol/areas/platform/bridge.js";
import { BridgeMessageType } from "#src/protocol/areas/platform/bridge.js";

import { createHandle } from "./handles.ts";
import type { HandleData } from "./handles.ts";
import { invocationField } from "./invocation.ts";
import { decodeValue, encodeValue } from "./values.ts";

let lastCallId = 0;

function invokeOnHandle({
  handle,
  data,
  member,
  args
}: {
  handle: object;
  data: HandleData;
  member: string;
  args: unknown[];
}) {
  return call({
    kind: "method",
    target: handle,
    member,
    args,
    ...(data.thread !== undefined && {
      thread: data.thread
    })
  });
}

/** Makes the handle for an object of the host: its method calls are bridge calls. */
export function makeHandle(data: HandleData) {
  return createHandle({
    data,
    invoke: invokeOnHandle
  });
}

/** A value off the wire, with the objects of the host as handles. */
export function decodeResult(value: BridgeValue) {
  return decodeValue({
    value,
    makeHandle
  });
}

/** A call as the wire carries it; `isKept` is for the batch, which answers only the results it is asked for. */
export function wireCall({ spec, isKept = true }: { spec: CallSpec; isKept?: boolean }) {
  const target = "target" in spec && spec.target !== undefined ? { target: encodeValue(spec.target) } : {};
  return {
    kind: spec.kind,
    ...("class" in spec &&
      spec.class !== undefined && {
        class: spec.class
      }),
    ...target,
    ...("member" in spec && {
      member: spec.member
    }),
    ...(spec.descriptor !== undefined && {
      descriptor: spec.descriptor
    }),
    ...(spec.args !== undefined && {
      args: spec.args.map(encodeValue)
    }),
    ...(spec.thread !== undefined && {
      thread: spec.thread
    }),
    ...(!isKept && {
      isKept
    })
  };
}

/** Sends one request that may be cancelled: when the signal aborts, the host is told, and the promise rejects. */
export async function cancellable<Answer>({
  signal,
  send
}: {
  signal: AbortSignal | undefined;
  send: (callId: number) => Promise<Answer>;
}) {
  signal?.throwIfAborted();
  const callId = lastCallId++;
  function onAbort() {
    ideLink().notify(BridgeMessageType.BRIDGE_CANCEL, { callId });
  }

  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    return await Promise.race([
      send(callId),
      ...(signal
        ? [new Promise<never>((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason)))]
        : [])
    ]);
  } finally {
    signal?.removeEventListener("abort", onAbort);
  }
}

/**
 * Calls any method, constructor or field of the IDE's Java classes by name. Arguments cross by value (numbers,
 * strings, arrays, maps, enum names) or as handles; an object comes back as a handle whose methods are calls too.
 *
 * @example
 * const project = await bridge.call({ kind: "root", member: "project" });
 * const manager = await bridge.call({ kind: "static", class: "com.intellij.openapi.fileEditor.FileEditorManager", member: "getInstance", args: [project] });
 * const names = await bridge.call<string[]>({ kind: "method", target: manager, member: "getSelectedFiles" });
 *
 * @param spec - What to call, and optionally the thread and a signal that cancels it.
 * @returns What the Java call returned.
 */
export async function call<Result = unknown>(spec: CallSpec) {
  const answer = await cancellable({
    signal: spec.signal,
    send: callId =>
      ideLink().sendMessage(BridgeMessageType.BRIDGE_CALL, {
        callId,
        ...invocationField(),
        call: wireCall({ spec })
      })
  });
  return decodeResult(answer.value) as Result;
}
