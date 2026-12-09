package com.avi12.intellijsvelte.metadata.model

/**
 * Writes a [Model] as JSON: one extension point, topic or type per line, in the model's sorted order, so two
 * builds of an IDE compare line by line. An absent value is left out, never written as null.
 */
internal object ModelJson {
  const val SCHEMA_VERSION = 2
  private const val CONTROL_LIMIT = ' '
  private const val HEX = 16
  private const val ESCAPE_WIDTH = 4
  private val ESCAPES =
    mapOf(
      '"' to "\\\"",
      '\\' to "\\\\",
      '\n' to "\\n",
      '\r' to "\\r",
      '\t' to "\\t"
    )

  fun write(model: Model): String =
    buildString {
      append("{\n")
      append("\"schemaVersion\":$SCHEMA_VERSION,\n")
      append("\"build\":${value(model.build)},\n")
      append("\"depth\":${model.depth},\n")
      append("\"extensionPoints\":${lines(model.extensionPoints.map(::point))},\n")
      append("\"listenerTopics\":${lines(model.listenerTopics.map(::topic))},\n")
      append("\"types\":${lines(model.types.map(::type))},\n")
      append("\"classes\":${entries(model.classes)}\n")
      append("}\n")
    }

  private fun lines(items: List<Map<String, Any?>>): String =
    items.joinToString(",\n", "[\n", "\n]", transform = ::value).takeIf { items.isNotEmpty() } ?: "[]"

  private fun entries(classes: Map<String, ClassFacts>): String {
    val lines = classes.map { (name, facts) -> "${quoted(name)}:${value(KotlinJson.facts(facts))}" }
    return lines.joinToString(",\n", "{\n", "\n}").takeIf { lines.isNotEmpty() } ?: "{}"
  }

  private fun point(point: ExtensionPoint): Map<String, Any?> =
    mapOf(
      "name" to point.name,
      "area" to point.area,
      "isDynamic" to point.isDynamic,
      "declaringPlugin" to point.declaringPlugin,
      "kind" to point.kind,
      "beanClass" to point.beanClass,
      "baseType" to point.baseType,
      "attributes" to
        point.attributes.map {
          mapOf(
            "name" to it.name,
            "via" to it.via,
            "type" to it.type,
            "javaType" to it.javaType,
            "isRequired" to it.isRequired,
            "enumValues" to it.enumValues,
            "implements" to it.implements
          )
        },
      "apiStatus" to point.apiStatus,
      "uses" to point.uses
    )

  private fun topic(topic: ListenerTopic): Map<String, Any?> =
    mapOf(
      "listenerInterface" to topic.listenerInterface,
      "topicClass" to topic.topicClass,
      "topicField" to topic.topicField,
      "area" to topic.area,
      "uses" to topic.uses
    )

  private fun type(type: TypeInfo): Map<String, Any?> =
    mapOf(
      "name" to type.name,
      "kind" to type.kind,
      "superTypes" to type.superTypes,
      "apiStatus" to type.apiStatus,
      "isKotlin" to type.isKotlin,
      "signature" to type.signature,
      "members" to type.members.map(::member)
    )

  private fun member(member: Member): Map<String, Any?> =
    mapOf(
      "name" to member.name,
      "jvmDescriptor" to member.jvmDescriptor,
      "signature" to member.signature,
      "parameters" to
        member.parameters.map {
          mapOf(
            "name" to it.name,
            "type" to it.type,
            "isNullable" to it.isNullable,
            "nullableArguments" to it.nullableArguments
          )
        },
      "returnType" to member.returnType,
      "isReturnNullable" to member.isReturnNullable,
      "isStatic" to member.isStatic,
      "isAbstract" to member.isAbstract,
      "isFinal" to member.isFinal,
      "kotlin" to member.kotlin?.let(KotlinJson::member),
      "isSuspend" to member.isSuspend,
      "apiStatus" to member.apiStatus
    )

  private fun value(value: Any?): String =
    when (value) {
      is String -> {
        quoted(value)
      }

      is Map<*, *> -> {
        value.entries
          .filter { it.value != null }
          .joinToString(",", "{", "}") { "${quoted(it.key.toString())}:${value(it.value)}" }
      }

      is Iterable<*> -> {
        value.joinToString(",", "[", "]", transform = ::value)
      }

      else -> {
        value.toString()
      }
    }

  private fun quoted(text: String): String =
    buildString {
      append('"')
      for (character in text) {
        append(ESCAPES[character] ?: character.takeIf { it >= CONTROL_LIMIT } ?: unicodeEscape(character))
      }
      append('"')
    }

  private fun unicodeEscape(character: Char): String = "\\u" + character.code.toString(HEX).padStart(ESCAPE_WIDTH, '0')
}
