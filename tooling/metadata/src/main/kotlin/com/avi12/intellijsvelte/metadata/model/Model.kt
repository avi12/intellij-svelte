package com.avi12.intellijsvelte.metadata.model

/** Everything the dumper learns about one IDE build; `model.json` is this, sorted. */
internal data class Model(
  val build: String,
  val depth: Int,
  val extensionPoints: List<ExtensionPoint>,
  val listenerTopics: List<ListenerTopic>,
  val types: List<TypeInfo>,
  val classes: Map<String, ClassFacts>
)

internal data class ExtensionPoint(
  val name: String,
  val area: String,
  val isDynamic: Boolean,
  val declaringPlugin: String,
  val kind: String,
  val beanClass: String?,
  val baseType: String?,
  val attributes: List<BeanAttribute>,
  val apiStatus: List<String>,
  val uses: Int
)

/** One thing an extension of a bean point says in XML: an attribute or a child tag. */
internal data class BeanAttribute(
  val name: String,
  val via: String,
  val type: String,
  val javaType: String?,
  val isRequired: Boolean,
  val enumValues: List<String>?,
  val implements: String?
)

internal data class ListenerTopic(
  val listenerInterface: String,
  val topicClass: String?,
  val topicField: String?,
  val area: String,
  val uses: Int
)

internal data class TypeInfo(
  val name: String,
  val kind: String,
  val superTypes: List<String>,
  val apiStatus: List<String>,
  val isKotlin: Boolean,
  val signature: String?,
  val members: List<Member>
)

internal data class Member(
  val name: String,
  val jvmDescriptor: String,
  val signature: String?,
  val parameters: List<Parameter>,
  val returnType: String,
  val isReturnNullable: Boolean?,
  val isStatic: Boolean,
  val isAbstract: Boolean,
  val isFinal: Boolean,
  val kotlin: KotlinMember?,
  val isSuspend: Boolean,
  val apiStatus: List<String>
)

internal data class Parameter(
  val name: String?,
  val type: String,
  val isNullable: Boolean?,
  val nullableArguments: List<Int>? = null
)

/** The closed sets of words the model uses, each named once. */
internal object Words {
  const val AREA_APPLICATION = "application"
  const val AREA_PROJECT = "project"
  const val AREA_MODULE = "module"
  const val AREA_UNKNOWN = "unknown"

  const val KIND_BEAN = "bean"
  const val KIND_INTERFACE = "interface"
  const val KIND_ABSTRACT_CLASS = "abstractClass"
  const val KIND_CLASS = "class"
  const val KIND_ENUM = "enum"
  const val KIND_ANNOTATION = "annotation"
  const val KIND_UNKNOWN = "unknown"

  const val MEMBER_FUNCTION = "function"
  const val MEMBER_GETTER = "getter"
  const val MEMBER_SETTER = "setter"

  const val VARIANCE_IN = "in"
  const val VARIANCE_OUT = "out"

  const val VIA_ATTRIBUTE = "attribute"
  const val VIA_TAG = "tag"
  const val VIA_OTHER = "other"

  const val TYPE_STRING = "string"
  const val TYPE_BOOLEAN = "boolean"
  const val TYPE_INT = "int"
  const val TYPE_NUMBER = "number"
  const val TYPE_ENUM = "enum"
  const val TYPE_CLASS = "class"
  const val TYPE_OTHER = "other"
}
