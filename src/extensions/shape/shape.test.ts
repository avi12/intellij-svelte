import assert from "node:assert/strict";
import { test } from "node:test";

import { EXTENSION_MODEL } from "#src/extensions/fixtures/model.js";
import { parseMethodSignature } from "#src/extensions/jvm/jvm-signature.js";

import { kotlinLiteral, kotlinReader, kotlinZero } from "./shape-kotlin.ts";
import { ShapeKind, shapeOf, shapeSchema } from "./shape.ts";
import type { Shape } from "./shape.ts";
import { shapeType } from "./ts-types.ts";

function shapeOfResult({ signature, isNullable = false }: { signature: string; isNullable?: boolean }) {
  return shapeOf({
    type: parseMethodSignature(signature).result,
    isNullable,
    model: EXTENSION_MODEL
  });
}

function reasonOf(signature: string) {
  const result = shapeOfResult({ signature });
  if ("shape" in result) {
    throw new Error(`${signature} has a shape`);
  }

  return result.reason;
}

function shape({ signature, isNullable = false }: { signature: string; isNullable?: boolean }) {
  const result = shapeOfResult({
    signature,
    isNullable
  });
  if ("reason" in result) {
    throw new Error(result.reason);
  }

  return result.shape;
}

test("what crosses by value gets a shape, and an object of the IDE says why not", () => {
  assert.deepEqual(shape({ signature: "()Z" }), {
    kind: ShapeKind.BOOLEAN,
    isNullable: false
  });
  assert.deepEqual(
    shape({
      signature: "()Ljava/lang/CharSequence;",
      isNullable: true
    }),
    {
      kind: ShapeKind.STRING,
      isNullable: true
    }
  );
  assert.deepEqual(shape({ signature: "()Ldemo/Level;" }), {
    kind: ShapeKind.ENUM,
    isNullable: false,
    enumType: "demo.Level"
  });
  assert.deepEqual(shape({ signature: "()Ljava/util/List<Ljava/lang/Integer;>;" }), {
    kind: ShapeKind.LIST,
    isNullable: false,
    item: {
      kind: ShapeKind.INT,
      isNullable: false
    }
  });
  assert.equal(shape({ signature: "()[Ljava/lang/String;" }).kind, ShapeKind.STRING_ARRAY);
  assert.match(reasonOf("()Ljavax/swing/Icon;"), /javax\.swing\.Icon is an object of the IDE/u);
  assert.match(reasonOf("()[I"), /array/u);
});

test("the schema accepts what the shape names and, for a nullable answer, nothing", () => {
  const text = shapeSchema(
    shape({
      signature: "()Ljava/lang/String;",
      isNullable: true
    })
  );
  assert.equal(text.safeParse("a").success, true);
  assert.equal(text.safeParse(undefined).success, true);
  assert.equal(text.safeParse(3).success, false);
  const whole = shapeSchema(shape({ signature: "()I" }));
  assert.equal(whole.safeParse(3).success, true);
  assert.equal(whole.safeParse(3.5).success, false);
  assert.equal(shapeSchema(shape({ signature: "()Ldemo/Level;" })).safeParse({ $enum: "HIGH" }).success, true);
});

test("a shape is a TypeScript type, a Kotlin reader and the answer when Node gives none", () => {
  const names: Shape = shape({ signature: "()Ljava/util/List<Ljava/lang/String;>;" });
  assert.equal(shapeType(names), "readonly string[]");
  assert.equal(kotlinReader(names), "ValueKind.listOf(ValueKind.TEXT)");
  assert.equal(kotlinZero(names), "emptyList()");
  assert.equal(
    kotlinZero(
      shape({
        signature: "()Ljava/lang/String;",
        isNullable: true
      })
    ),
    "null"
  );
  assert.equal(kotlinZero(shape({ signature: "()Ldemo/Level;" })), undefined);
  assert.equal(kotlinReader(shape({ signature: "()Ldemo/Level;" })), "ValueKind.enumOf(demo.Level::valueOf)");
});

test("a value fixed at build time is written as a Kotlin literal of its shape", () => {
  assert.equal(
    kotlinLiteral({
      value: 'a "quoted" $name',
      shape: shape({ signature: "()Ljava/lang/String;" })
    }),
    '"a \\"quoted\\" \\$name"'
  );
  assert.equal(
    kotlinLiteral({
      value: 7,
      shape: shape({ signature: "()J" })
    }),
    "7L"
  );
  assert.equal(
    kotlinLiteral({
      value: 2,
      shape: shape({ signature: "()D" })
    }),
    "2.0"
  );
  assert.equal(
    kotlinLiteral({
      value: ["a", "b"],
      shape: shape({ signature: "()[Ljava/lang/String;" })
    }),
    'arrayOf("a", "b")'
  );
  assert.equal(
    kotlinLiteral({
      value: null,
      shape: shape({
        signature: "()Ljava/lang/String;",
        isNullable: true
      })
    }),
    "null"
  );
  assert.throws(
    () =>
      kotlinLiteral({
        value: null,
        shape: shape({ signature: "()Z" })
      }),
    /cannot be null/u
  );
  assert.throws(
    () =>
      kotlinLiteral({
        value: "x",
        shape: shape({ signature: "()Z" })
      }),
    /not a boolean/u
  );
});
