package com.avi12.intellijsvelte.metadata.model

/** A member as Kotlin declares it, which the JVM method alone does not say. */
internal data class KotlinMember(
  val kind: String,
  val name: String,
  /** A `var`, seen from its getter, whose setter a plugin may override. */
  val isMutable: Boolean,
  val typeParameters: List<KotlinTypeParameter>,
  val receiver: KotlinType?,
  val parameters: List<KotlinType>,
  val result: KotlinType
)

internal data class KotlinTypeParameter(
  val name: String,
  val bounds: List<KotlinType>
)

/** A type as Kotlin writes it: a class by its binary name, or a type variable. */
internal data class KotlinType(
  val className: String?,
  val variable: String?,
  val arguments: List<KotlinArgument>,
  val isNullable: Boolean,
  val isSuspend: Boolean,
  val isDefinitelyNonNull: Boolean
)

/** One type argument; no type is `*`. */
internal data class KotlinArgument(
  val variance: String?,
  val type: KotlinType?
)

/** What the generated classes must know about a class their signatures name, kept only when there is something to say. */
internal data class ClassFacts(
  /** How many type arguments it takes. */
  val arity: Int,
  /** Kotlin `internal`, which compiles to a public class. */
  val isInternal: Boolean,
  val isFinal: Boolean,
  /** The only classes the JVM or the compiler lets extend it. */
  val permitted: List<String>,
  val value: ValueClass?
) {
  val isNotable: Boolean get() = arity > 0 || isInternal || isFinal || permitted.isNotEmpty() || value != null
}

/** A Kotlin value class, which JVM signatures replace with what it wraps. */
internal data class ValueClass(
  /** The wrapped property, when it is public. */
  val property: String?,
  val isConstructible: Boolean
)
