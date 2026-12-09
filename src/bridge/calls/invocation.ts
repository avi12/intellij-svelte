import { AsyncLocalStorage } from "node:async_hooks";

// Which call of the platform the running code answers. While the IDE waits for that answer, the host runs the
// bridge calls that carry its id on the waiting thread itself, so they have its locks and cannot deadlock it.

const invocations = new AsyncLocalStorage<number>();

/** Runs `run` as the answer to the platform's call `invocationId`; with none, as it is. */
export function runInInvocation<Result>({
  invocationId,
  run
}: {
  invocationId: number | undefined;
  run: () => Result;
}) {
  return invocationId === undefined ? run() : invocations.run(invocationId, run);
}

/** The `invocationId` a bridge request made now should carry. */
export function invocationField() {
  const invocationId = invocations.getStore();
  return invocationId === undefined ? {} : { invocationId };
}
