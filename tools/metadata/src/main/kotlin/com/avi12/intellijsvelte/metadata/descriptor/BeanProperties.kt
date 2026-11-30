package com.avi12.intellijsvelte.metadata.descriptor

import com.avi12.intellijsvelte.metadata.classes.RawAnnotation
import com.avi12.intellijsvelte.metadata.classes.RawClass
import com.avi12.intellijsvelte.metadata.classes.RawMethod
import com.avi12.intellijsvelte.metadata.classes.internalName
import com.avi12.intellijsvelte.metadata.ide.JarIndex
import com.avi12.intellijsvelte.metadata.model.Words

/** A property of a bean class the XML serializer binds, before its type is classified. */
internal data class BeanProperty(
  val name: String,
  val via: String,
  val descriptor: String?,
  val isRequired: Boolean
)

/**
 * Finds what a bean class binds from XML: the fields and accessors annotated `@Attribute`, `@Tag` and the other
 * serializer annotations, in the class and everything it extends. Kotlin puts a property's annotations on a
 * synthetic `getName$annotations` method, which is read as that property.
 */
internal class BeanProperties(
  private val index: JarIndex
) {
  private data class Mark(
    val property: String,
    val descriptor: String?,
    val annotations: List<RawAnnotation>
  )

  fun of(beanClass: String): List<BeanProperty> =
    generateSequence(index.read(internalName(beanClass))) { it.superName?.let(index::read) }
      .flatMap(::marks)
      .groupBy { it.property }
      .values
      .mapNotNull(::toProperty)
      .distinctBy { it.via to it.name }

  private fun marks(raw: RawClass): List<Mark> {
    val fields = raw.fields.filter { !it.isStatic }.map { Mark(it.name, it.descriptor, it.annotations) }
    val accessors =
      raw.methods.mapNotNull { method ->
        accessedProperty(method)?.let { Mark(it, accessedDescriptor(method), method.annotations) }
      }
    return fields + accessors
  }

  /** Kotlin names the holder of a property's annotations `getName$annotations`, or `isName$annotations` as is. */
  private fun accessedProperty(method: RawMethod): String? {
    val isKotlinHolder = method.name.endsWith(KOTLIN_ANNOTATIONS_SUFFIX)
    val name = method.name.removeSuffix(KOTLIN_ANNOTATIONS_SUFFIX)
    val prefix = ACCESSOR_PREFIXES.firstOrNull { name.startsWith(it) && name.length > it.length }
    return when {
      prefix == null -> null
      isKotlinHolder && prefix == BOOLEAN_PREFIX -> name
      else -> name.removePrefix(prefix).replaceFirstChar(Char::lowercaseChar)
    }
  }

  private fun accessedDescriptor(method: RawMethod): String? {
    val returned = method.descriptor.substringAfterLast(')')
    val isGetter = !method.name.endsWith(KOTLIN_ANNOTATIONS_SUFFIX) && returned != VOID
    return returned.takeIf { isGetter }
  }

  private fun toProperty(marks: List<Mark>): BeanProperty? {
    val annotations = marks.flatMap { it.annotations }
    val bindings = annotations.filter { it.descriptor.startsWith(SERIALIZER_ANNOTATIONS) }
    val isBound = bindings.isNotEmpty() && bindings.none { it.descriptor == TRANSIENT }
    if (!isBound) {
      return null
    }
    val property = marks.first().property
    val named = bindings.firstOrNull { it.descriptor in VIA }
    val writtenName = (named?.values?.get(VALUE) as? String)?.ifEmpty { null }
    return BeanProperty(
      name = writtenName ?: property,
      via = VIA[named?.descriptor] ?: Words.VIA_OTHER,
      descriptor = marks.firstNotNullOfOrNull { it.descriptor },
      isRequired = annotations.any { it.descriptor == REQUIRED }
    )
  }

  private companion object {
    const val SERIALIZER_ANNOTATIONS = "Lcom/intellij/util/xmlb/annotations/"
    const val TRANSIENT = "Lcom/intellij/util/xmlb/annotations/Transient;"
    const val REQUIRED = "Lcom/intellij/openapi/extensions/RequiredElement;"
    const val KOTLIN_ANNOTATIONS_SUFFIX = "\$annotations"
    const val VALUE = "value"
    const val VOID = "V"
    const val BOOLEAN_PREFIX = "is"
    val ACCESSOR_PREFIXES = listOf("get", "set", BOOLEAN_PREFIX)
    val VIA =
      mapOf(
        "Lcom/intellij/util/xmlb/annotations/Attribute;" to Words.VIA_ATTRIBUTE,
        "Lcom/intellij/util/xmlb/annotations/Tag;" to Words.VIA_TAG
      )
  }
}
