import { resolvePolicy, substituteFor } from "#src/extensions/policy/policy.js";
import { Wait } from "#src/extensions/policy/wait.js";
import type { WaitOverride } from "#src/extensions/policy/wait.js";
import type { Adapter } from "#src/extensions/shape/adapters.js";
import { kotlinLiteral } from "#src/extensions/shape/shape-kotlin.js";
import { shapeOf } from "#src/extensions/shape/shape.js";
import type { Exposed } from "#src/extensions/surface/exposed.js";
import type { SurfaceMember } from "#src/extensions/surface/surface.js";
import type { Model } from "#src/metadata/model.js";

import type { PlannedMethod } from "./emit.ts";

function planMethod({
  member,
  model,
  value,
  override
}: {
  member: SurfaceMember;
  model: Model;
  value: unknown;
  override: WaitOverride | undefined;
}) {
  if (!member.kotlin.isSupported) {
    return { reason: member.kotlin.reason };
  }

  const answer = shapeOf({
    type: member.result,
    isNullable: member.isResultNullable,
    model
  });
  if ("reason" in answer) {
    return { reason: answer.reason };
  }

  const resolved = resolvePolicy({
    member,
    shape: answer.shape,
    isConstant: value !== undefined && typeof value !== "function",
    override
  });
  if ("reason" in resolved) {
    return { reason: resolved.reason };
  }

  const planned: PlannedMethod = {
    member,
    shape: answer.shape,
    policy: resolved.policy,
    ...(resolved.policy.wait === Wait.CONSTANT && {
      constant: kotlinLiteral({
        value,
        shape: answer.shape
      })
    })
  };
  return { planned };
}

/**
 * The methods a class overrides.
 *
 * @param options - The model, the base type, the methods an extension can give, the extension's own methods
 *   and waits, and whether it is a real extension file (`isStrict`: only its methods are overridden, and one it
 *   cannot answer is an error) or the catalog's proof (every method that can be answered is).
 * @returns The planned methods, or the reason the extension cannot be built.
 */
export function planMethods({
  model,
  baseType,
  exposed,
  adapter,
  implementation,
  waits,
  isStrict
}: {
  model: Model;
  baseType: string;
  exposed: Exposed;
  adapter: Adapter | undefined;
  implementation: Readonly<Record<string, unknown>>;
  waits: Readonly<Record<string, WaitOverride | undefined>>;
  isStrict: boolean;
}) {
  const unknown = Object.keys(implementation).filter(
    name => !exposed.members.has(name) && !adapter?.methods.some(method => method.name === name)
  );
  if (unknown.length > 0) {
    return {
      reason: `${unknown.join(", ")} is not a method of ${baseType}; its methods are ${[...exposed.members.keys()].join(", ")}`
    };
  }

  const methods: PlannedMethod[] = [];
  for (const [name, member] of exposed.members) {
    const isGiven = name in implementation || !isStrict;
    if (!isGiven && !member.isAbstract) {
      continue;
    }

    if (!isGiven) {
      return { reason: `${name} must be implemented: ${baseType} declares it abstract` };
    }

    const planned = planMethod({
      member,
      model,
      value: implementation[name],
      override: waits[name]
    });
    if ("planned" in planned) {
      methods.push(planned.planned);
    } else if (isStrict || member.isAbstract) {
      return {
        reason: `${name} cannot be answered from TypeScript: ${planned.reason}; use ${substituteFor({
          baseType,
          name,
          reason: planned.reason
        })}`
      };
    }
  }

  const missing = adapter?.methods.filter(method => method.isRequired && !(method.name in implementation)) ?? [];
  const isMissingAdapterMethod = isStrict && missing.length > 0;
  return isMissingAdapterMethod
    ? { reason: `${missing.map(method => method.name).join(", ")} must be implemented` }
    : { methods };
}
