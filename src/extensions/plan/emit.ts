import { Wait } from "#src/extensions/policy/wait.js";
import type { MethodPolicy } from "#src/extensions/policy/wait.js";
import { kotlinReader } from "#src/extensions/shape/shape-kotlin.js";
import type { Shape } from "#src/extensions/shape/shape.js";
import type { SurfaceMember } from "#src/extensions/surface/surface.js";
import { kotlinFile, kotlinString } from "#src/shims/kotlin.js";

// The Kotlin class of one extension: it extends the base type and each method
// it overrides forwards to Node under its wait policy. Everything is spelled
// out by the metadata and the policy table; nothing here knows a point.

/** One method the generated class overrides, with what decides how it waits. */
export interface PlannedMethod {
  readonly member: SurfaceMember;
  readonly shape: Shape;
  readonly policy: MethodPolicy;
  /** The value written into the class, for a method the extension file gives as a constant. */
  readonly constant?: string;
}

/** Everything the class is written from. */
export interface ExtensionClass {
  /** The class name, in the generated package; also the file's name. */
  readonly className: string;
  readonly extensionId: string;
  readonly pointName: string;
  /** The base type with its type arguments, as the supertype clause writes it. */
  readonly supertype: string;
  /** Whether the base type is an interface; else the class extends it and calls its constructor. */
  readonly isInterface: boolean;
  readonly baseArguments: readonly string[];
  readonly methods: readonly PlannedMethod[];
  /** Members the catalog's adapters add, as source lines. */
  readonly extraMembers?: readonly string[] | undefined;
}

const KEYWORDS = new Set(["in", "is", "as", "fun", "val", "var", "when", "object", "typeof", "null", "true", "false"]);
const RUNTIME = "com.avi12.intellijsvelte.shims";
const INDENT = "  ";

function memberName(name: string) {
  return KEYWORDS.has(name) ? `\`${name}\`` : name;
}

function waiting(policy: MethodPolicy) {
  if (policy.wait === Wait.CACHED) {
    return "Waiting.cached()";
  }

  return policy.wait === Wait.WAIT_EDT_BOUNDED
    ? `Waiting.edtBounded(${policy.timeoutMs})`
    : `Waiting.cancellable(${policy.timeoutMs})`;
}

function call({ extensionId, member }: { extensionId: string; member: SurfaceMember }) {
  const names = member.parameters.map((_type, index) => `p${index}`);
  return `${kotlinString(extensionId)}, ${kotlinString(member.name)}, listOf<Any?>(${names.join(", ")})`;
}

function answerExpression({ method, extensionId }: { method: PlannedMethod; extensionId: string }) {
  const { member, shape, policy } = method;
  const target = call({
    extensionId,
    member
  });
  const answer =
    policy.wait === Wait.SUSPEND
      ? `ExtensionCall.suspending(${target}, ${kotlinReader(shape)})`
      : `ExtensionCall.ask(${target}, ${waiting(policy)}, ${kotlinReader(shape)})`;
  return `${answer} ?: ${policy.defaultAnswer ?? "null"}`;
}

function override({ method, extensionId }: { method: PlannedMethod; extensionId: string }) {
  const { member, policy, constant } = method;
  if (!member.kotlin.isSupported) {
    throw new Error(`${member.name} has no Kotlin spelling: ${member.kotlin.reason}`);
  }

  const parameters = member.kotlin.parameters.map((type, index) => `p${index}: ${type}`).join(", ");
  if (member.propertyName !== undefined) {
    const head = `${INDENT}override val ${member.propertyName}: ${member.kotlin.result}`;
    return policy.wait === Wait.CONSTANT
      ? `${head} = ${constant ?? "null"}`
      : `${head}
${INDENT}${INDENT}get() = ${answerExpression({
          method,
          extensionId
        })}`;
  }

  const head = `${INDENT}override ${policy.wait === Wait.SUSPEND ? "suspend " : ""}fun ${memberName(member.name)}(${parameters})`;
  if (policy.wait === Wait.NOTIFY) {
    return `${head} {
${INDENT}${INDENT}ExtensionCall.tell(${call({
      extensionId,
      member
    })})
${INDENT}}`;
  }

  const answer =
    policy.wait === Wait.CONSTANT
      ? (constant ?? "null")
      : `
${INDENT}${INDENT}${answerExpression({
          method,
          extensionId
        })}`;
  return `${head}: ${member.kotlin.result} =${policy.wait === Wait.CONSTANT ? " " : ""}${answer}`;
}

/**
 * Writes the Kotlin class of an extension.
 *
 * @param spec - The class, the base type and the planned methods.
 * @returns The file for the host project and the class name `plugin.xml` points at.
 */
export function renderExtensionClass(spec: ExtensionClass) {
  const { className, extensionId, pointName, supertype, isInterface, baseArguments, methods, extraMembers = [] } = spec;
  const base = isInterface ? supertype : `${supertype}(${baseArguments.join(", ")})`;
  return kotlinFile({
    name: className,
    imports: [`${RUNTIME}.ExtensionCall`, `${RUNTIME}.ValueKind`, `${RUNTIME}.Waiting`],
    declaration: [
      "/**",
      ` * The extension ${extensionId} of ${pointName}: each method forwards to the plugin's app.`,
      " * Generated from an extension entrypoint by intellij-svelte; do not edit.",
      " */",
      `class ${className} : ${base} {`,
      ...methods.map(method =>
        override({
          method,
          extensionId
        })
      ),
      ...extraMembers,
      "}"
    ]
  });
}
