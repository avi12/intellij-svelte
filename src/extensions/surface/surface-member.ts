import { parseMethodSignature } from "#src/extensions/jvm/jvm-signature.js";
import type { JvmType } from "#src/extensions/jvm/jvm-signature.js";
import { kotlinType, UnsupportedError } from "#src/extensions/jvm/kotlin-types.js";
import type { ClassArity, TypeEnvironment } from "#src/extensions/jvm/kotlin-types.js";
import { KOTLIN_EXTENSION_MEMBERS, KOTLIN_PROPERTY_MEMBERS } from "#src/extensions/policy/policy-table.js";
import type { Model } from "#src/metadata/model.js";

type ModelMember = Model["types"][number]["members"][number];

const CONTINUATION = "kotlin.coroutines.Continuation";
const IDENTIFIER = /^[a-z][A-Za-z0-9]*$/u;
const RESERVED_NAMES = new Set([
  "in",
  "is",
  "as",
  "fun",
  "val",
  "var",
  "when",
  "object",
  "typeof",
  "default",
  "delete",
  "new",
  "function",
  "class",
  "this",
  "null",
  "true",
  "false",
  "package",
  "interface",
  "return",
  "const",
  "let"
]);
const RETIRED = ["deprecated", "scheduledForRemoval", "obsolete", "internal"];
const GETTER = /^(get|is)([A-Z]\w*)$/u;

/** One method a generated class overrides. */
export interface SurfaceMember {
  readonly name: string;
  readonly descriptor: string;
  readonly isAbstract: boolean;
  readonly isSuspend: boolean;
  readonly isRetired: boolean;
  readonly owner: string;
  /** The Kotlin property a getter of a Kotlin type is, which is overridden as `override val`, not as a function. */
  readonly propertyName: string | undefined;
  /** The parameters as the JVM types them, the continuation of a suspend method left out. */
  readonly parameters: readonly JvmType[];
  /** What the model calls each parameter, when that is a name TypeScript and Kotlin can use; else `argN`. */
  readonly parameterNames: readonly string[];
  readonly nullableParameters: readonly boolean[];
  readonly result: JvmType;
  readonly isResultNullable: boolean;
  /** The Kotlin text of each parameter's type (with its `?`) and of the result, or why one cannot be written. */
  readonly kotlin:
    | {
        readonly isSupported: true;
        readonly parameters: readonly string[];
        readonly result: string;
      }
    | {
        readonly isSupported: false;
        readonly reason: string;
      };
}

function usableName(name: string | undefined) {
  return name !== undefined && IDENTIFIER.test(name) && !RESERVED_NAMES.has(name) ? name : undefined;
}

function propertyOf({
  name,
  owner,
  parameterCount,
  result,
  isKotlinProperty
}: {
  name: string;
  owner: string;
  parameterCount: number;
  result: JvmType;
  isKotlinProperty: boolean | null | undefined;
}) {
  const isVoid = result.kind === "primitive" && result.code === "V";
  const match = GETTER.exec(name);
  const isListedProperty = isKotlinProperty === true || KOTLIN_PROPERTY_MEMBERS.has(`${owner}#${name}`);
  const isGetter = isListedProperty && parameterCount === 0 && !isVoid && match !== null;
  if (!isGetter) {
    return undefined;
  }

  const [, prefix = "", rest = ""] = match ?? [];
  return prefix === "is" ? name : `${rest.charAt(0).toLowerCase()}${rest.slice(1)}`;
}

/**
 * Describes one member of the model for the generated class.
 *
 * @param options - The member, the type that declares it, what its type variables
 *   stand for, and how to write raw generic classes.
 * @returns The member with its types in Kotlin, or the reason they cannot be written.
 */
export function describeMember({
  member,
  owner,
  environment,
  arity
}: {
  member: ModelMember;
  owner: string;
  environment: TypeEnvironment;
  arity: ClassArity;
}) {
  const signature = parseMethodSignature(member.signature ?? member.jvmDescriptor);
  const parameters = member.isSuspend ? signature.parameters.slice(0, -1) : signature.parameters;
  const continuation = signature.parameters.at(-1);
  const suspendResult =
    continuation?.kind === "class" && continuation.name === CONTINUATION ? continuation.args[0]?.type : undefined;
  const result = member.isSuspend ? (suspendResult ?? signature.result) : signature.result;
  // What a suspend method's `Object` result may be null is not in the model, and a non-null answer fits either way.
  const isResultNullable = member.isReturnNullable === true && !member.isSuspend;

  function written() {
    if (signature.formals.length > 0) {
      throw new UnsupportedError("it is a generic method");
    }

    if (
      member.parameters[0]?.name?.startsWith("$this$") === true ||
      KOTLIN_EXTENSION_MEMBERS.has(`${owner}#${member.name}`)
    ) {
      throw new UnsupportedError("it is a Kotlin extension function, which TypeScript has no way to write");
    }

    return {
      isSupported: true as const,
      parameters: parameters.map((type, index) => {
        const text = kotlinType({
          type,
          environment,
          arity
        });
        return type.kind !== "primitive" && member.parameters[index]?.isNullable === true ? `${text}?` : text;
      }),
      result: `${kotlinType({
        type: result,
        environment,
        arity
      })}${isResultNullable && result.kind !== "primitive" ? "?" : ""}`
    };
  }

  let kotlin: SurfaceMember["kotlin"];
  try {
    kotlin = written();
  } catch (error) {
    if (!(error instanceof UnsupportedError)) {
      throw error;
    }

    kotlin = {
      isSupported: false,
      reason: error.message
    };
  }

  const described: SurfaceMember = {
    name: member.name,
    descriptor: member.jvmDescriptor,
    isAbstract: member.isAbstract,
    isSuspend: member.isSuspend,
    isRetired: member.apiStatus.some(status => RETIRED.includes(status)),
    owner,
    propertyName: member.isSuspend
      ? undefined
      : propertyOf({
          name: member.name,
          owner,
          parameterCount: parameters.length,
          result,
          isKotlinProperty: member.isKotlinProperty
        }),
    parameters,
    parameterNames: parameters.map((_type, index) => usableName(member.parameters[index]?.name) ?? `arg${index}`),
    nullableParameters: parameters.map((_type, index) => member.parameters[index]?.isNullable === true),
    result,
    isResultNullable,
    kotlin
  };
  return described;
}
