package com.avi12.intellijsvelte.metadata.classes

import org.objectweb.asm.Type

/** What annotations say about a declaration, in the model's words. */
internal object Annotations {
  private val API_STATUS =
    mapOf(
      "Lorg/jetbrains/annotations/ApiStatus\$Internal;" to "internal",
      "Lorg/jetbrains/annotations/ApiStatus\$Experimental;" to "experimental",
      "Lorg/jetbrains/annotations/ApiStatus\$OverrideOnly;" to "overrideOnly",
      "Lorg/jetbrains/annotations/ApiStatus\$NonExtendable;" to "nonExtendable",
      "Lorg/jetbrains/annotations/ApiStatus\$Obsolete;" to "obsolete",
      "Lorg/jetbrains/annotations/ApiStatus\$ScheduledForRemoval;" to "scheduledForRemoval",
      "Ljava/lang/Deprecated;" to "deprecated",
      "Lkotlin/Deprecated;" to "deprecated"
    )
  private val NULLABLE_NAMES = setOf("Nullable")
  private val NOT_NULL_NAMES = setOf("NotNull", "NonNull", "Nonnull")

  fun apiStatus(descriptors: List<String>): List<String> = descriptors.mapNotNull(API_STATUS::get).distinct().sorted()

  /** True or false when an annotation says so, null when none does. */
  fun nullability(descriptors: List<String>): Boolean? {
    val names = descriptors.map { it.substringAfterLast('/').substringAfterLast('$').removeSuffix(";") }
    return when {
      names.any(NULLABLE_NAMES::contains) -> true
      names.any(NOT_NULL_NAMES::contains) -> false
      else -> null
    }
  }
}

/** A JVM internal name (`a/b/C$D`) as the model writes a class: `a.b.C$D`. */
internal fun className(internalName: String): String = internalName.replace('/', '.')

/** A class as the model writes it, back to the name the jars know it by. */
internal fun internalName(className: String): String = className.replace('.', '/')

/** A type descriptor as the model writes a type: `int`, `java.lang.String`, `a.b.C[]`. */
internal fun typeName(type: Type): String = type.className
