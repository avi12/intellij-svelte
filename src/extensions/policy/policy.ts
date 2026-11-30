import { kotlinZero } from "#src/extensions/shape/shape-kotlin.js";
import { ShapeKind } from "#src/extensions/shape/shape.js";
import type { Shape } from "#src/extensions/shape/shape.js";
import type { SurfaceMember } from "#src/extensions/surface/surface.js";

import { CURATED_POLICIES, SUBSTITUTES } from "./policy-table.ts";
import { DEFAULT_TIMEOUT_MS, Wait } from "./wait.ts";
import type { WaitOverride } from "./wait.ts";

const BRIDGE_SUBSTITUTE =
  "a curated adapter of the catalog, or the bridge (`intellij-svelte/bridge`) which hands IDE objects over by handle";

/**
 * What to use instead of answering `name` of `baseType` from TypeScript; from the rules of `SUBSTITUTES`, which read
 * the base type, the method's name and the reason it cannot be answered (which names the type in the way).
 */
export function substituteFor({ baseType, name, reason }: { baseType: string; name: string; reason: string }) {
  return (
    SUBSTITUTES.find(({ pattern }) => [baseType, name, reason].some(text => pattern.test(text)))?.substitute ??
    BRIDGE_SUBSTITUTE
  );
}

function waitFor({ member, shape }: { member: SurfaceMember; shape: Shape }) {
  if (member.isSuspend) {
    return Wait.SUSPEND;
  }

  return shape.kind === ShapeKind.VOID ? Wait.NOTIFY : Wait.WAIT_CANCELLABLE;
}

/**
 * How one method waits for Node: the policy table first, then the signature
 * (`suspend` awaits, `void` notifies, anything else waits cancellably), then
 * what the extension's own `waits` says.
 *
 * @param options - The method, its answer's shape, whether the extension file gives it as a constant, and its override.
 * @returns The policy; a reason when the method cannot be answered (an enum answer has no default to fall back on).
 */
export function resolvePolicy({
  member,
  shape,
  isConstant,
  override
}: {
  member: SurfaceMember;
  shape: Shape;
  isConstant: boolean;
  override: WaitOverride | undefined;
}) {
  const curated = CURATED_POLICIES[`${member.owner}#${member.name}`];
  const signatureWait = waitFor({
    member,
    shape
  });
  const wait = isConstant ? Wait.CONSTANT : (override?.wait ?? curated?.wait ?? signatureWait);
  const defaultAnswer = curated?.defaultAnswer ?? kotlinZero(shape);
  const isWaiting = wait !== Wait.NOTIFY && wait !== Wait.CONSTANT;
  if (isWaiting && defaultAnswer === undefined) {
    return { reason: `its ${shape.kind} answer has no default for when Node does not answer in time` };
  }

  const isBounded = wait === Wait.WAIT_EDT_BOUNDED || wait === Wait.CACHED;
  const defaultTimeout = isBounded
    ? DEFAULT_TIMEOUT_MS[Wait.WAIT_EDT_BOUNDED]
    : DEFAULT_TIMEOUT_MS[Wait.WAIT_CANCELLABLE];
  return {
    policy: {
      wait,
      timeoutMs: override?.timeoutMs ?? curated?.timeoutMs ?? defaultTimeout,
      defaultAnswer: isWaiting ? defaultAnswer : undefined
    }
  };
}
