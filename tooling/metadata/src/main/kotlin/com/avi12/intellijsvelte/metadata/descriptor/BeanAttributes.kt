package com.avi12.intellijsvelte.metadata.descriptor

import com.avi12.intellijsvelte.metadata.classes.internalName
import com.avi12.intellijsvelte.metadata.classes.typeName
import com.avi12.intellijsvelte.metadata.ide.JarIndex
import com.avi12.intellijsvelte.metadata.model.BeanAttribute
import com.avi12.intellijsvelte.metadata.model.Words
import org.objectweb.asm.Type

/**
 * The attributes of a bean extension point: the bound properties of its bean class with their types, and which of
 * them name a class - because the point says so (`<with implements>`), or because an extension inside this IDE
 * passes the name of a class there.
 */
internal class BeanAttributes(
  private val index: JarIndex
) {
  private val properties = BeanProperties(index)

  fun of(
    beanClass: String,
    point: DeclaredPoint,
    uses: List<ExtensionUse>
  ): List<BeanAttribute> {
    val declared = properties.of(beanClass).map(::classify)
    val known = declared.map { it.via to it.name }.toSet()
    val unbound =
      (point.withClauses.map { it.via to it.name } + observedClasses(uses))
        .distinct()
        .filter { it !in known }
        .map { (via, name) -> BeanAttribute(name, via, Words.TYPE_CLASS, null, false, null, null) }
    return (declared + unbound)
      .map { attribute -> withClass(attribute, point, uses) }
      .sortedWith(compareBy({ it.name }, { it.via }))
  }

  private fun classify(property: BeanProperty): BeanAttribute {
    val descriptor = property.descriptor
    val simple = SIMPLE_TYPES[descriptor]
    val enumValues = descriptor?.let(::enumValues)
    val type =
      when {
        property.via == Words.VIA_OTHER -> Words.TYPE_OTHER
        simple != null -> simple
        enumValues != null -> Words.TYPE_ENUM
        else -> Words.TYPE_OTHER
      }
    return BeanAttribute(
      name = property.name,
      via = property.via,
      type = type,
      javaType = descriptor?.let { typeName(Type.getType(it)) },
      isRequired = property.isRequired,
      enumValues = enumValues.takeIf { type == Words.TYPE_ENUM },
      implements = null
    )
  }

  private fun enumValues(descriptor: String): List<String>? {
    val type = Type.getType(descriptor)
    val raw = type.takeIf { it.sort == Type.OBJECT }?.let { index.read(it.internalName) }
    return raw
      ?.takeIf { it.isEnum }
      ?.fields
      ?.filter { it.isEnumConstant }
      ?.map { it.name }
  }

  private fun withClass(
    attribute: BeanAttribute,
    point: DeclaredPoint,
    uses: List<ExtensionUse>
  ): BeanAttribute {
    val clause = point.withClauses.firstOrNull { it.via == attribute.via && it.name == attribute.name }
    val canNameClass = attribute.type == Words.TYPE_STRING || attribute.type == Words.TYPE_OTHER
    val isObserved = canNameClass && (attribute.via to attribute.name) in observedClasses(uses)
    val isClassName = clause != null || isObserved
    return if (isClassName) {
      attribute.copy(type = Words.TYPE_CLASS, implements = clause?.implements, enumValues = null)
    } else {
      attribute
    }
  }

  private fun observedClasses(uses: List<ExtensionUse>): Set<Pair<String, String>> =
    uses
      .flatMap { use ->
        use.attributes.filter { isClass(it.value) }.map { Words.VIA_ATTRIBUTE to it.key } +
          use.tags.filter { isClass(it.value) }.map { Words.VIA_TAG to it.key }
      }.toSet()

  private fun isClass(value: String): Boolean = '.' in value && internalName(value) in index

  private companion object {
    val SIMPLE_TYPES =
      mapOf(
        "Ljava/lang/String;" to Words.TYPE_STRING,
        "Z" to Words.TYPE_BOOLEAN,
        "Ljava/lang/Boolean;" to Words.TYPE_BOOLEAN,
        "I" to Words.TYPE_INT,
        "J" to Words.TYPE_INT,
        "S" to Words.TYPE_INT,
        "B" to Words.TYPE_INT,
        "Ljava/lang/Integer;" to Words.TYPE_INT,
        "Ljava/lang/Long;" to Words.TYPE_INT,
        "F" to Words.TYPE_NUMBER,
        "D" to Words.TYPE_NUMBER,
        "Ljava/lang/Float;" to Words.TYPE_NUMBER,
        "Ljava/lang/Double;" to Words.TYPE_NUMBER
      )
  }
}
