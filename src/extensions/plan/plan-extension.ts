import { UnsupportedError } from "#src/extensions/jvm/kotlin-types.js";
import { Wait } from "#src/extensions/policy/wait.js";
import type { WaitOverride } from "#src/extensions/policy/wait.js";
import { ADAPTERS } from "#src/extensions/shape/adapters.js";
import type { Shape } from "#src/extensions/shape/shape.js";
import { baseConstructorArguments } from "#src/extensions/surface/constructor-shape.js";
import { exposeMembers } from "#src/extensions/surface/exposed.js";
import { buildSurface } from "#src/extensions/surface/surface.js";
import type { Model } from "#src/metadata/model.js";
import { generatedClass } from "#src/shims/kotlin.js";

import { renderExtensionClass } from "./emit.ts";
import { planMethods } from "./plan-methods.ts";
import { renderPointElement } from "./point-xml.ts";
import { resolvePoint } from "./point.ts";
import type { PointRules } from "./point.ts";

/** An extension as the extension file gives it (`defineExtension` returns this). */
export interface RawExtension {
  readonly point: string;
  readonly implementation: Readonly<Record<string, unknown>>;
  readonly options?:
    | {
        readonly id?: string | undefined;
        readonly attributes?: Readonly<Record<string, unknown>> | undefined;
        readonly waits?: Readonly<Record<string, WaitOverride | undefined>> | undefined;
      }
    | undefined;
}

/** What the build keeps of one extension. */
export interface PlannedExtension {
  readonly id: string;
  readonly point: string;
  /** A module the descriptor must depend on for the point. */
  readonly dependency: string | undefined;
  readonly className: string;
  /** The Kotlin file for the host project: its path inside the host's Kotlin sources, and its text. */
  readonly kotlin: {
    readonly path: string;
    readonly text: string;
  };
  /** The `<extensions>` child that registers the class. */
  readonly xml: readonly string[];
  /** The shape of every answer Node gives, by method, which the app checks answers against. */
  readonly shapes: Readonly<Record<string, Shape>>;
}

function pascal(id: string) {
  return id
    .split(/[^A-Za-z0-9]+/u)
    .filter(word => word.length > 0)
    .map(word => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join("");
}

function surfaceOf({ model, baseType, refuse }: { model: Model; baseType: string; refuse(reason: string): never }) {
  try {
    return buildSurface({
      model,
      baseType
    });
  } catch (error) {
    return error instanceof UnsupportedError ? refuse(error.message) : refuse(String(error));
  }
}

/**
 * Plans one extension: checks it against the model and writes its class.
 *
 * @param options - The model, the extension, its id, the config's rules, and `isStrict` (an extension file: only the
 *   methods it gives are overridden and anything it cannot answer is an error) or not (every method that can be
 *   answered is, which is how the catalog is proven).
 * @returns The class, the line of `plugin.xml` and the answers' shapes; throws an error naming the extension, the
 *   point and the fix.
 */
export function planExtension({
  model,
  extension,
  id,
  rules,
  isStrict
}: {
  model: Model;
  extension: RawExtension;
  id: string;
  rules?: PointRules | undefined;
  isStrict: boolean;
}) {
  const point = resolvePoint({
    model,
    name: extension.point,
    rules
  });
  function refuse(reason: string): never {
    throw new Error(`extension "${id}" of ${point.name}: ${reason}`);
  }

  const surface = surfaceOf({
    model,
    baseType: point.baseType,
    refuse
  });
  const base = baseConstructorArguments(surface);
  if ("reason" in base) {
    return refuse(base.reason);
  }

  const adapter = ADAPTERS[point.baseType];
  const exposed = exposeMembers({
    surface,
    adapter
  });
  if (exposed.ambiguous.length > 0) {
    return refuse(
      `${exposed.ambiguous.join(", ")} has several abstract overloads, which one function cannot implement`
    );
  }

  const planned = planMethods({
    model,
    baseType: point.baseType,
    exposed,
    adapter,
    implementation: extension.implementation,
    waits: extension.options?.waits ?? {},
    isStrict
  });
  if ("reason" in planned) {
    return refuse(planned.reason);
  }

  const className = `Ext${pascal(id)}`;
  const answered = planned.methods.filter(method => method.policy.wait !== Wait.CONSTANT);
  const result: PlannedExtension = {
    id,
    point: point.name,
    dependency: point.dependency,
    className,
    kotlin: renderExtensionClass({
      className,
      extensionId: id,
      pointName: point.name,
      supertype: surface.supertype,
      isInterface: point.isInterface,
      baseArguments: base.arguments,
      methods: planned.methods,
      extraMembers: adapter?.members(id)
    }),
    xml: renderPointElement({
      point,
      className: generatedClass(className),
      attributes: extension.options?.attributes ?? {},
      onError: refuse
    }),
    shapes: Object.fromEntries([
      ...answered.map(method => [method.member.name, method.shape]),
      ...(adapter?.methods.map(method => [method.name, method.shape]) ?? [])
    ])
  };
  return result;
}
