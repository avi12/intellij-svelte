package com.avi12.intellijsvelte.metadata.classes.kotlin

import com.avi12.intellijsvelte.metadata.classes.RawClass
import com.avi12.intellijsvelte.metadata.model.KotlinMember
import com.avi12.intellijsvelte.metadata.model.ValueClass
import com.avi12.intellijsvelte.metadata.model.Words
import kotlin.metadata.KmClass
import kotlin.metadata.KmFunction
import kotlin.metadata.KmProperty
import kotlin.metadata.Modality
import kotlin.metadata.Visibility
import kotlin.metadata.isValue
import kotlin.metadata.isVar
import kotlin.metadata.jvm.KotlinClassMetadata
import kotlin.metadata.jvm.Metadata
import kotlin.metadata.jvm.getterSignature
import kotlin.metadata.jvm.setterSignature
import kotlin.metadata.jvm.signature
import kotlin.metadata.modality
import kotlin.metadata.visibility

/** What the Kotlin metadata of a class file declares, read with the compiler's own library. */
internal class KotlinDeclarations private constructor(
  private val declared: KmClass
) {
  val isInternal: Boolean get() = declared.visibility == Visibility.INTERNAL
  val isSealed: Boolean get() = declared.modality == Modality.SEALED

  val valueClass: ValueClass?
    get() {
      val isWrapper = declared.isValue
      if (!isWrapper) {
        return null
      }
      val property = declared.properties.firstOrNull { it.name == declared.inlineClassUnderlyingPropertyName }
      return ValueClass(
        property = property?.takeIf { it.visibility == Visibility.PUBLIC }?.name,
        isConstructible = declared.constructors.any { it.visibility == Visibility.PUBLIC }
      )
    }

  /** The declarations by the name and descriptor of the JVM method each compiles to. */
  val members: Map<String, KotlinMember> by lazy {
    val names = declared.typeParameters.associate { it.id to it.name }
    val functions = declared.functions.mapNotNull { function(it, names) }
    val accessors = declared.properties.flatMap { accessors(it, names) }
    (functions + accessors).toMap()
  }

  private fun function(
    function: KmFunction,
    classNames: Map<Int, String>
  ): Pair<String, KotlinMember>? {
    val jvm = function.signature ?: return null
    val types = KotlinTypes(classNames + function.typeParameters.associate { it.id to it.name })
    val member =
      KotlinMember(
        kind = Words.MEMBER_FUNCTION,
        name = function.name,
        isMutable = false,
        typeParameters = function.typeParameters.map(types::parameter),
        receiver = function.receiverParameterType?.let(types::read),
        parameters = function.valueParameters.map { types.read(it.type) },
        result = types.read(function.returnType)
      )
    return jvm.toString() to member
  }

  private fun accessors(
    property: KmProperty,
    classNames: Map<Int, String>
  ): List<Pair<String, KotlinMember>> {
    val types = KotlinTypes(classNames + property.typeParameters.associate { it.id to it.name })
    val value = types.read(property.returnType)
    val isSettable = property.isVar && property.setter?.visibility != Visibility.PRIVATE
    val getter =
      KotlinMember(
        kind = Words.MEMBER_GETTER,
        name = property.name,
        isMutable = isSettable,
        typeParameters = property.typeParameters.map(types::parameter),
        receiver = property.receiverParameterType?.let(types::read),
        parameters = emptyList(),
        result = value
      )
    val setter = getter.copy(kind = Words.MEMBER_SETTER, parameters = listOf(value), result = KotlinTypes.UNIT)
    return listOfNotNull(
      property.getterSignature?.let { it.toString() to getter },
      property.setterSignature?.let { it.toString() to setter }
    )
  }

  companion object {
    /** The declarations of a Kotlin class; none for a Java class, a file facade or metadata that cannot be read. */
    fun of(raw: RawClass): KotlinDeclarations? {
      val values = raw.metadata ?: return null
      val header =
        Metadata(
          kind = values["k"] as? Int,
          metadataVersion = values["mv"] as? IntArray,
          data1 = strings(values["d1"]),
          data2 = strings(values["d2"]),
          extraString = values["xs"] as? String,
          packageName = values["pn"] as? String,
          extraInt = values["xi"] as? Int
        )
      val read = runCatching { KotlinClassMetadata.readLenient(header) }.getOrNull()
      return (read as? KotlinClassMetadata.Class)?.let { KotlinDeclarations(it.kmClass) }
    }

    private fun strings(value: Any?): Array<String>? = (value as? List<*>)?.filterIsInstance<String>()?.toTypedArray()
  }
}
