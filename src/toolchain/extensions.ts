import { z } from "zod";

import { CATALOG } from "#src/extensions/catalog.js";
import type { ExtensionNeed } from "#src/extensions/needs.js";
import { shapeDescriptionSchema } from "#src/extensions/shape.js";
import type { WaitOverride } from "#src/extensions/wait.js";
import type { Model } from "#src/metadata/model.js";

import { runStep, toolchain } from "./addon.ts";
import type { NativeExtensionModel, ToolchainExports } from "./exports.ts";

/** How a method given as a function crosses to the planner, which needs only to know it is there. */
const FUNCTION_KEY = "$function";
const FUNCTION = { [FUNCTION_KEY]: true };

const plannedExtensionSchema = z.strictObject({
  id: z.string(),
  point: z.string(),
  /** A module the descriptor must depend on for the point. */
  dependency: z.string().optional(),
  /** The bundled plugin of the point: the class compiles against it and registers behind an optional dependency. */
  plugin: z.string().optional(),
  /** The `defaultExtensionNs` of `xml`, when it is not the platform's. */
  namespace: z.string().optional(),
  className: z.string(),
  /** The Kotlin file for the host project: its path inside the host's Kotlin sources, and its text. */
  kotlin: z.strictObject({
    path: z.string(),
    text: z.string()
  }),
  /** The `<extensions>` child that registers the class. */
  xml: z.array(z.string()),
  /** The shape of every answer Node gives, by method, which the app checks answers against. */
  shapes: z.record(z.string(), shapeDescriptionSchema)
});
const sampleSchema = z.array(
  z.strictObject({
    point: z.string(),
    category: z.string(),
    planned: plannedExtensionSchema.optional(),
    reason: z.string().optional()
  })
);
const attributesSchema = z.record(z.string(), z.unknown());

/** What the build keeps of one extension. */
export type PlannedExtension = z.infer<typeof plannedExtensionSchema>;

/** An extension as the extension file gives it (`defineExtension` returns this). */
export interface RawExtension {
  readonly point: string;
  readonly implementation: Readonly<Record<string, unknown>>;
  readonly options?:
    | {
        readonly id?: string | undefined;
        readonly attributes?: Readonly<Record<string, unknown>> | undefined;
        readonly waits?: Readonly<Record<string, WaitOverride | undefined>> | undefined;
        readonly needs?: readonly ExtensionNeed[] | undefined;
      }
    | undefined;
}

/** What `extensions` in the config may say. */
export interface PointRules {
  readonly allowInternal?: boolean | undefined;
}

// A model is read and indexed by the addon once per build of the addon
const indexedModels = new WeakMap<ToolchainExports, WeakMap<Model, NativeExtensionModel>>();

function indexed(model: Model) {
  const addon = toolchain();
  const models = indexedModels.get(addon) ?? new WeakMap<Model, NativeExtensionModel>();
  indexedModels.set(addon, models);
  const known = models.get(model) ?? new addon.ExtensionModel(JSON.stringify(model));
  models.set(model, known);
  return known;
}

function crossing({ point, implementation, options }: RawExtension) {
  return {
    point,
    implementation: Object.fromEntries(
      Object.entries(implementation).map(([name, value]) => [
        name,
        typeof value === "function" || value === undefined ? FUNCTION : value
      ])
    ),
    options: {
      attributes: options?.attributes,
      waits: options?.waits,
      needs: options?.needs
    }
  };
}

/**
 * Plans one extension: checks it against the model and writes its class.
 *
 * @param options - The model, the extension, its id, the config's rules, and `isStrict` (an extension file: only the
 *   methods it gives are overridden and anything it cannot answer is an error) or not (every method that can be
 *   answered is, which is how the catalog is proven).
 * @returns The class, the line of `plugin.xml` and the answers' shapes.
 * @throws {Error} Naming the extension, the point and the fix.
 * @example
 *   const planned = planExtension({ model, extension, id: "demo", isStrict: true });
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
  const native = indexed(model);
  return runStep({
    step: request => native.planExtension(request),
    input: {
      extension: crossing(extension),
      id,
      rules,
      isStrict
    },
    schema: plannedExtensionSchema
  });
}

/**
 * The text of `src/extensions/generated/extension-points.ts` for a model.
 *
 * @example
 *   writeFileSync(output, renderExtensionTypings(model));
 */
export function renderExtensionTypings(model: Model) {
  return indexed(model).renderTypings();
}

/**
 * Plans a sample of the model's points: the catalog's working points first, then classes drawn evenly from every
 * category of base type up to `count`, then examples of every way a point is refused, each with its reason. Without
 * `count` every point of the model is planned.
 *
 * @example
 *   const results = planSample({ model, count: 40 });
 */
export function planSample({
  model,
  count,
  isInternalAllowed = false
}: {
  model: Model;
  count?: number | undefined;
  isInternalAllowed?: boolean;
}) {
  const native = indexed(model);
  return runStep({
    step: request => native.planSample(request),
    input: {
      count,
      rules: {
        allowInternal: isInternalAllowed
      },
      catalog: CATALOG.map(({ point, status }) => ({
        point,
        status
      }))
    },
    schema: sampleSchema
  });
}

/**
 * Placeholder values for the attributes a point cannot do without, to plan it without an extension file.
 *
 * @example
 *   const attributes = dummyAttributes({ model, name: "com.intellij.toolWindow" });
 */
export function dummyAttributes({ model, name }: { model: Model; name: string }) {
  const answer: unknown = JSON.parse(indexed(model).dummyAttributes(name));
  return attributesSchema.parse(answer);
}
