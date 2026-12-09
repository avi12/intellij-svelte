package com.avi12.intellijsvelte.metadata.model

/** The Kotlin facts as the maps [ModelJson] writes; a false flag and an empty list are left out. */
internal object KotlinJson {
  fun member(member: KotlinMember): Map<String, Any?> =
    mapOf(
      "kind" to member.kind,
      "name" to member.name,
      "isMutable" to flag(member.isMutable),
      "typeParameters" to
        member.typeParameters.map { mapOf("name" to it.name, "bounds" to it.bounds.map(::type)) },
      "receiver" to member.receiver?.let(::type),
      "parameters" to member.parameters.map(::type),
      "result" to type(member.result)
    )

  fun facts(facts: ClassFacts): Map<String, Any?> =
    mapOf(
      "arity" to facts.arity,
      "isInternal" to flag(facts.isInternal),
      "isFinal" to flag(facts.isFinal),
      "permitted" to facts.permitted.takeIf { it.isNotEmpty() },
      "value" to
        facts.value?.let { mapOf("property" to it.property, "isConstructible" to it.isConstructible) }
    )

  private fun type(type: KotlinType): Map<String, Any?> =
    mapOf(
      "class" to type.className,
      "variable" to type.variable,
      "arguments" to
        type.arguments
          .map { mapOf("variance" to it.variance, "type" to it.type?.let(::type)) }
          .takeIf { it.isNotEmpty() },
      "isNullable" to flag(type.isNullable),
      "isSuspend" to flag(type.isSuspend),
      "isDefinitelyNonNull" to flag(type.isDefinitelyNonNull)
    )

  private fun flag(isSet: Boolean): Boolean? = isSet.takeIf { it }
}
