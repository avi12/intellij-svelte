import { planExtension } from "#src/extensions/plan/plan-extension.js";
import type { PlannedExtension } from "#src/extensions/plan/plan-extension.js";
import { resolvePoint } from "#src/extensions/plan/point.js";
import { buildSurface } from "#src/extensions/surface/surface.js";
import { errorMessage } from "#src/lib/errors.js";
import type { Model } from "#src/metadata/model.js";

import { CATALOG } from "./catalog.ts";

// The generator proven on shapes, not on a handful of points: a sample of the
// IDE's own extension points that covers every shape of base type, planned as
// if an extension implemented everything it can. The host's Gradle build then
// compiles what this writes (`scripts/extensions/compile-sample.ts`).

const REFUSED = "refused";

/** The kinds of base type the sample draws from. */
const Category = {
  VOID_ONLY: "interface with void methods only",
  SUSPEND: "has suspend methods",
  CONSTRUCTOR_ARGUMENTS: "abstract class whose constructor takes arguments",
  GENERIC: "generic base type",
  ABSTRACT_CLASS: "abstract class",
  INTERFACE: "interface"
} as const;

type Category = (typeof Category)[keyof typeof Category];

/** One point of the sample: built into a class, or refused with the reason. */
type SampleResult =
  | {
      readonly point: string;
      readonly category: Category | typeof REFUSED;
      readonly planned: PlannedExtension;
    }
  | {
      readonly point: string;
      readonly category: Category | typeof REFUSED;
      readonly reason: string;
    };

function categoryOf({ model, name }: { model: Model; name: string }) {
  try {
    const point = resolvePoint({
      model,
      name
    });
    const surface = buildSurface({
      model,
      baseType: point.baseType
    });
    const hasOnlyConstructorsWithArguments =
      surface.constructors.length > 0 && surface.constructors.every(parameters => parameters.length > 0);
    if (point.isAbstractClass && hasOnlyConstructorsWithArguments) {
      return Category.CONSTRUCTOR_ARGUMENTS;
    }

    if (surface.supertype.includes("<")) {
      return Category.GENERIC;
    }

    if (surface.members.some(member => member.isSuspend)) {
      return Category.SUSPEND;
    }

    if (point.isAbstractClass) {
      return Category.ABSTRACT_CLASS;
    }

    return surface.members.every(member => member.result.kind === "primitive" && member.result.code === "V")
      ? Category.VOID_ONLY
      : Category.INTERFACE;
  } catch {
    return undefined;
  }
}

function refusalExamples({ model, perReason }: { model: Model; perReason: number }) {
  const byReason = new Map<string, string[]>();
  for (const point of model.extensionPoints) {
    try {
      resolvePoint({
        model,
        name: point.name
      });
    } catch (error) {
      const reason = String(error)
        .replace(/^Error: extension point \S+: /u, "")
        .slice(0, 25);
      byReason.set(reason, [...(byReason.get(reason) ?? []), point.name]);
    }
  }

  return [...byReason.values()].flatMap(names => names.slice(0, perReason));
}

/** Placeholder values for the attributes a point cannot do without, to plan it without an extension file. */
export function dummyAttributes({ model, name }: { model: Model; name: string }) {
  const point = model.extensionPoints.find(candidate => candidate.name === name);
  return Object.fromEntries(
    (point?.attributes ?? [])
      .filter(attribute => attribute.isRequired && attribute.implements === undefined)
      .map(attribute => [attribute.name, "sample"])
  );
}

function tryPlan({ model, name }: { model: Model; name: string }) {
  const category =
    categoryOf({
      model,
      name
    }) ?? REFUSED;
  try {
    const planned = planExtension({
      model,
      extension: {
        point: name,
        implementation: {},
        options: {
          attributes: dummyAttributes({
            model,
            name
          })
        }
      },
      id: `sample-${name.replaceAll(".", "-")}`,
      isStrict: false
    });
    return {
      point: name,
      category,
      planned
    } satisfies SampleResult;
  } catch (error) {
    return {
      point: name,
      category,
      reason: errorMessage(error)
    } satisfies SampleResult;
  }
}

/**
 * Plans a sample of the model's points.
 *
 * @param options - The model and how many classes to build; the catalog's working points are always in.
 * @returns The classes built (drawn evenly from every category of base type, skipping points that are refused), then
 *   examples of every way a point is refused, each with its reason.
 */
export function planSample({ model, count }: { model: Model; count: number }) {
  const byCategory = new Map<Category, string[]>();
  for (const point of model.extensionPoints.toSorted((first, second) => (first.name < second.name ? -1 : 1))) {
    const category = point.isDynamic
      ? categoryOf({
          model,
          name: point.name
        })
      : undefined;
    if (category !== undefined) {
      byCategory.set(category, [...(byCategory.get(category) ?? []), point.name]);
    }
  }

  const queues = [
    CATALOG.filter(entry => entry.status !== "refused").map(entry => entry.point),
    ...[...byCategory.values()].map(names => names.filter((_name, index) => index % 3 === 0))
  ];
  const results: SampleResult[] = [];
  const seen = new Set<string>();
  while (results.length < count && queues.some(queue => queue.length > 0)) {
    for (const queue of queues) {
      const next = queue.shift();
      const isSkipped = next === undefined || seen.has(next) || results.length >= count;
      if (isSkipped) {
        continue;
      }

      seen.add(next);
      const result = tryPlan({
        model,
        name: next
      });
      if ("planned" in result) {
        results.push(result);
      }
    }
  }

  return [
    ...results,
    ...refusalExamples({
      model,
      perReason: 2
    }).map(name =>
      tryPlan({
        model,
        name
      })
    )
  ];
}
