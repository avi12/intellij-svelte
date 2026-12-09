// One result shape for a seam that can fail: a discriminated union, so a missed case fails the type check.

/** The two ends of an {@link Outcome}. */
export const OutcomeKind = {
  OK: "ok",
  FAILED: "failed"
} as const;

interface OkOutcome<Value> {
  readonly kind: typeof OutcomeKind.OK;
  readonly value: Value;
}

interface FailedOutcome<Reason> {
  readonly kind: typeof OutcomeKind.FAILED;
  readonly reason: Reason;
}

/** What a seam returns: the value it made, or why it could not. */
export type Outcome<Value = void, Reason = string> = OkOutcome<Value> | FailedOutcome<Reason>;

/**
 * Wraps the value a seam made.
 *
 * @param value - What succeeded.
 * @returns An outcome of kind `ok`.
 * @example
 *   const outcome = ok(42);
 *   if (outcome.kind === OutcomeKind.OK) console.error(outcome.value);
 */
export function ok<Value>(value: Value) {
  return {
    kind: OutcomeKind.OK,
    value
  };
}

/**
 * Wraps why a seam could not make its value.
 *
 * @param reason - What went wrong.
 * @returns An outcome of kind `failed`.
 * @example
 *   const outcome = failed("the adapter is gone");
 *   if (outcome.kind === OutcomeKind.FAILED) console.error(outcome.reason);
 */
export function failed<Reason = string>(reason: Reason) {
  return {
    kind: OutcomeKind.FAILED,
    reason
  };
}

/**
 * The last branch of an exhaustive `switch`: a case left out makes the argument not `never`, and the type check fails.
 *
 * @param unhandled - The value no case matched.
 * @returns Never; it throws if reached at run time.
 * @example
 *   switch (outcome.kind) { case OutcomeKind.OK: return 1; case OutcomeKind.FAILED: return 0; default: return assertNever(outcome); }
 */
export function assertNever(unhandled: never): never {
  throw new Error(`an unhandled case: ${JSON.stringify(unhandled)}`);
}
