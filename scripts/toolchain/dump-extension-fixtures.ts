import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { EXTENSION_MODEL } from "#src/extensions/fixtures/model.js";
import { parseClassSignature, parseMethodSignature } from "#src/extensions/jvm/jvm-signature.js";
import { kotlinType } from "#src/extensions/jvm/kotlin-types.js";
import { planExtension } from "#src/extensions/plan/plan-extension.js";
import type { RawExtension } from "#src/extensions/plan/plan-extension.js";
import { kotlinLiteral, kotlinReader, kotlinZero } from "#src/extensions/shape/shape-kotlin.js";
import { shapeOf } from "#src/extensions/shape/shape.js";
import { shapeType, tsType } from "#src/extensions/shape/ts-types.js";
import { CATALOG } from "#src/extensions/typings/catalog.js";
import { dummyAttributes, planSample } from "#src/extensions/typings/sample.js";
import { renderExtensionTypings } from "#src/extensions/typings/typings.js";
import { errorMessage } from "#src/lib/errors.js";
import { loadCachedModel } from "#src/metadata/loader.js";
import type { Model } from "#src/metadata/model.js";

import {
  CLASS_SIGNATURES,
  KOTLIN_DESCRIPTORS,
  LITERALS,
  METHOD_SIGNATURES,
  PLAN_CASES,
  SHAPE_SIGNATURES
} from "./extension-fixture-cases.ts";

// Runs the TypeScript extension planner over the cases of src/extensions/**/*.test.ts (and the inputs of
// scripts/extensions/compile-sample.ts) and writes what it gives, so the Rust port in native/crates/toolchain
// asserts the same output:   node scripts/toolchain/dump-extension-fixtures.ts
// A method an extension gives as a function crosses to Rust as `{ "$function": true }`.

const OUTPUT = "native/crates/toolchain/tests/fixtures/extensions";
const IDE_BUILD = "WS-263.7307.202";
const GENERATED_TYPINGS = "src/extensions/generated/extension-points.ts";
const SAMPLE_COUNT = 40;
const FUNCTION_KEY = "$function";
const FUNCTION = { [FUNCTION_KEY]: true };
const FIXTURE_SAMPLE_COUNT = 4;

function write({ name, value }: { name: string; value: unknown }) {
  mkdirSync(OUTPUT, { recursive: true });
  writeFileSync(path.join(OUTPUT, name), `${JSON.stringify(value, undefined, 2)}\n`);
}

function outcome<Value>(run: () => Value) {
  try {
    return { ok: run() };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

function wire(extension: RawExtension) {
  return {
    ...extension,
    implementation: Object.fromEntries(
      Object.entries(extension.implementation).map(([name, value]) => [
        name,
        typeof value === "function" || value === undefined ? FUNCTION : value
      ])
    )
  };
}

function jvmFixture() {
  return {
    methods: METHOD_SIGNATURES.map(signature => ({
      signature,
      result: outcome(() => parseMethodSignature(signature))
    })),
    classes: CLASS_SIGNATURES.map(signature => ({
      signature,
      result: outcome(() => parseClassSignature(signature))
    })),
    kotlin: KOTLIN_DESCRIPTORS.map(({ descriptor, arity }) => ({
      descriptor,
      ...(arity !== undefined && {
        arity
      }),
      result: outcome(() =>
        kotlinType({
          type: parseMethodSignature(`()${descriptor}`).result,
          environment: new Map(),
          ...(arity !== undefined && {
            arity: (name: string) => arity[name] ?? 0
          })
        })
      )
    }))
  };
}

function shapeFixture() {
  return {
    shapes: [false, true].flatMap(isNullable =>
      SHAPE_SIGNATURES.map(signature => {
        const { result } = parseMethodSignature(signature);
        const answer = shapeOf({
          type: result,
          isNullable,
          model: EXTENSION_MODEL
        });
        return {
          signature,
          isNullable,
          tsType: tsType({
            type: result,
            model: EXTENSION_MODEL
          }),
          result:
            "reason" in answer
              ? { reason: answer.reason }
              : {
                  shape: answer.shape,
                  tsType: shapeType(answer.shape),
                  reader: kotlinReader(answer.shape),
                  zero: kotlinZero(answer.shape) ?? null
                }
        };
      })
    ),
    literals: LITERALS.map(({ signature, isNullable = false, value }) => {
      const answer = shapeOf({
        type: parseMethodSignature(signature).result,
        isNullable,
        model: EXTENSION_MODEL
      });
      if ("reason" in answer) {
        throw new Error(answer.reason);
      }

      return {
        signature,
        isNullable,
        value,
        result: outcome(() =>
          kotlinLiteral({
            value,
            shape: answer.shape
          })
        )
      };
    })
  };
}

function planCase({
  model,
  extension,
  id,
  isStrict,
  isInternalAllowed
}: {
  model: Model;
  extension: RawExtension;
  id: string;
  isStrict: boolean;
  isInternalAllowed?: boolean;
}) {
  return {
    request: {
      extension: wire(extension),
      id,
      isStrict,
      ...(isInternalAllowed !== undefined && {
        rules: {
          allowInternal: isInternalAllowed
        }
      })
    },
    result: outcome(() =>
      planExtension({
        model,
        extension,
        id,
        isStrict,
        ...(isInternalAllowed !== undefined && {
          rules: {
            allowInternal: isInternalAllowed
          }
        })
      })
    )
  };
}

function ideFixture() {
  const model = loadCachedModel(IDE_BUILD);
  if (model === undefined) {
    console.warn(`the model of ${IDE_BUILD} is not cached; the IDE fixture is left as it is`);
    return;
  }

  const typings = renderExtensionTypings(model);
  if (typings !== readFileSync(GENERATED_TYPINGS, "utf8")) {
    console.warn(`${GENERATED_TYPINGS} is not what the planner gives for ${IDE_BUILD}: run bun run gen:extensions`);
  }

  write({
    name: "ide.json",
    value: {
      build: IDE_BUILD,
      catalog: CATALOG.map(entry =>
        planCase({
          model,
          extension: {
            point: entry.point,
            implementation: {},
            options: {
              attributes: dummyAttributes({
                model,
                name: entry.point
              })
            }
          },
          id: "catalog",
          isStrict: false
        })
      ),
      sample: {
        count: SAMPLE_COUNT,
        results: planSample({
          model,
          count: SAMPLE_COUNT
        })
      },
      refusals: model.extensionPoints.map(({ name }) => {
        const planned = planCase({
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
          id: "every",
          isStrict: false
        }).result;
        return {
          point: name,
          ...("error" in planned ? { error: planned.error } : { lines: planned.ok.kotlin.text.split("\n").length })
        };
      })
    }
  });
}

write({
  name: "model.json",
  value: EXTENSION_MODEL
});
write({
  name: "jvm.json",
  value: jvmFixture()
});
write({
  name: "shape.json",
  value: shapeFixture()
});
write({
  name: "plan.json",
  value: PLAN_CASES.map(({ extension, isStrict = true, isInternalAllowed }) =>
    planCase({
      model: EXTENSION_MODEL,
      extension,
      id: "demo",
      isStrict,
      ...(isInternalAllowed !== undefined && {
        isInternalAllowed
      })
    })
  )
});
write({
  name: "typings.json",
  value: {
    text: renderExtensionTypings(EXTENSION_MODEL),
    catalog: CATALOG,
    sample: planSample({
      model: EXTENSION_MODEL,
      count: FIXTURE_SAMPLE_COUNT
    })
  }
});
ideFixture();
console.log(`wrote ${OUTPUT}`);
