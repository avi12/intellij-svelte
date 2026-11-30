import assert from "node:assert/strict";
import { test } from "node:test";

import { parseClassSignature, parseMethodSignature } from "./jvm-signature.ts";
import { kotlinType } from "./kotlin-types.ts";

const NO_VARIABLES = new Map<string, string>();

function written({ descriptor, arity }: { descriptor: string; arity?: (name: string) => number }) {
  const { result } = parseMethodSignature(`()${descriptor}`);
  return kotlinType({
    type: result,
    environment: NO_VARIABLES,
    ...(arity !== undefined && {
      arity
    })
  });
}

test("a descriptor reads into parameters and a result", () => {
  const { parameters, result } = parseMethodSignature("(Lfoo/Bar;I[Ljava/lang/String;)Z");
  assert.deepEqual(
    parameters.map(parameter => parameter.kind),
    ["class", "primitive", "array"]
  );
  assert.deepEqual(result, {
    kind: "primitive",
    code: "Z"
  });
});

test("a generic signature keeps type parameters, bounds and wildcards", () => {
  const signature = parseMethodSignature("<T:Ljava/lang/Object;>(Ljava/util/List<+TT;>;Ljava/lang/Class<*>;)TT;");
  assert.equal(signature.formals[0]?.name, "T");
  assert.equal(signature.parameters.length, 2);
  assert.deepEqual(signature.result, {
    kind: "variable",
    name: "T"
  });
  const list = signature.parameters[0];
  assert.equal(list?.kind === "class" && list.args[0]?.variance, "out");
});

test("a class signature lists its type parameters and supertypes, nested classes joined with a dollar", () => {
  const signature = parseClassSignature("<T::Ljava/lang/CharSequence;>Ljava/lang/Object;Lfoo/Outer<TT;>.Inner;");
  assert.equal(signature.formals[0]?.bounds[0]?.kind, "class");
  assert.deepEqual(
    signature.superTypes.map(type => (type.kind === "class" ? type.name : type.kind)),
    ["java.lang.Object", "foo.Outer$Inner"]
  );
});

test("Java types are written as the Kotlin types that stand for them", () => {
  assert.equal(written({ descriptor: "Ljava/lang/String;" }), "String");
  assert.equal(written({ descriptor: "Ljava/lang/Object;" }), "Any");
  assert.equal(written({ descriptor: "[I" }), "IntArray");
  assert.equal(written({ descriptor: "[Ljava/lang/String;" }), "Array<String>");
  assert.equal(
    written({ descriptor: "Ljava/util/Map$Entry<Ljava/lang/String;Ljava/lang/Integer;>;" }),
    "Map.Entry<String, Int>"
  );
  assert.equal(written({ descriptor: "Lfoo/Outer$Inner;" }), "foo.Outer.Inner");
});

test("a wildcard keeps its direction, except where the Kotlin type already has it", () => {
  assert.equal(written({ descriptor: "Ljava/util/List<+Ljava/lang/String;>;" }), "List<String>");
  assert.equal(
    written({ descriptor: "Ljava/util/Comparator<-Ljava/lang/String;>;" }),
    "java.util.Comparator<in String>"
  );
  assert.equal(written({ descriptor: "Ljava/util/Collection<-Lfoo/Item;>;" }), "MutableCollection<in foo.Item>");
  assert.equal(written({ descriptor: "Ljava/lang/Class<*>;" }), "java.lang.Class<*>");
});

test("a raw use of a generic class is written with stars, and a Kotlin function type as an arrow", () => {
  assert.equal(
    written({
      descriptor: "Lfoo/Box;",
      arity: name => (name === "foo.Box" ? 2 : 0)
    }),
    "foo.Box<*, *>"
  );
  assert.equal(
    written({ descriptor: "Lkotlin/jvm/functions/Function1<-Ljava/lang/String;+Lkotlin/Unit;>;" }),
    "(String) -> Unit"
  );
});

test("a type variable that no class gives a meaning to is the sign of a generic method", () => {
  assert.throws(() => written({ descriptor: "TT;" }), /generic method/u);
});
