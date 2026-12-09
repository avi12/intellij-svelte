package com.avi12.intellijsvelte.bridge.values

import com.avi12.intellijsvelte.bridge.BridgeFailure
import com.avi12.intellijsvelte.bridge.callbacks.Callbacks
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonBoolean
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.wire.Field
import java.lang.reflect.Array as ReflectArray

/**
 * The wire to Java, for a parameter of a known type: handles and the results of earlier calls come back as the
 * objects they name, numbers narrow to the parameter's type (and must fit), enums are found by name, lists, maps
 * and arrays are built from their elements.
 */
internal class ValueDecoder(
  private val handles: HandleTable,
  private val results: List<Any?>,
  private val callbacks: Callbacks? = null
) {
  fun decode(
    json: JsonValue,
    type: Class<*>
  ): Any? {
    val tagged = decodeTagged(json, type)
    return when {
      tagged != null -> {
        tagged
      }

      json is JsonNull -> {
        decodeNull(type)
      }

      Scalars.isScalar(type) -> {
        decodeScalar(json, type)
      }

      type == String::class.java || type == CharSequence::class.java -> {
        (json as? JsonString)?.value
          ?: mismatch(json, type)
      }

      type.isEnum -> {
        decodeEnum(json, type)
      }

      type.isArray -> {
        decodeArray(json, type)
      }

      else -> {
        decodeContainer(json, type)
      }
    }
  }

  private fun decodeTagged(
    json: JsonValue,
    type: Class<*>
  ): Any? {
    if (json !is JsonObject) {
      return null
    }
    if (json.members.containsKey(Field.CALLBACK_TAG)) {
      return implemented(json, type)
    }
    val handle = json.member(Field.HANDLE_TAG).intOrNull()
    val ref = json.member(Field.REF_TAG).intOrNull()
    val value =
      when {
        handle != null -> {
          handles.get(handle)
        }

        ref != null -> {
          results.getOrNull(ref)
            ?: throw BridgeFailure("\$ref $ref has no result: only earlier calls can be referenced")
        }

        json.members.containsKey(Field.ENUM_TAG) -> {
          return decodeEnum(json.member(Field.ENUM_TAG), type)
        }

        json.members.containsKey(Field.MAP_TAG) -> {
          return decodeMap(json.member(Field.MAP_TAG))
        }

        else -> {
          return null
        }
      }
    return value.takeIf { Scalars.boxed(type).isInstance(it) }
      ?: throw BridgeFailure("expected a ${type.name}, got a ${value.javaClass.name}")
  }

  private fun implemented(
    json: JsonObject,
    type: Class<*>
  ): Any = callbacks?.implement(json, type) ?: throw BridgeFailure("an implementation cannot be passed here")

  private fun decodeNull(type: Class<*>): Any? {
    if (type.isPrimitive) {
      throw BridgeFailure("null cannot be passed where ${type.name} is expected")
    }
    return null
  }

  private fun decodeScalar(
    json: JsonValue,
    type: Class<*>
  ): Any {
    val boxed = Scalars.boxed(type)
    return when {
      boxed == Boolean::class.javaObjectType -> (json as? JsonBoolean)?.isTrue ?: mismatch(json, type)
      boxed == Char::class.javaObjectType -> (json as? JsonString)?.value?.singleOrNull() ?: mismatch(json, type)
      json is JsonNumber -> Scalars.narrow(json.value, boxed)
      else -> mismatch(json, type)
    }
  }

  private fun decodeEnum(
    json: JsonValue,
    type: Class<*>
  ): Any {
    val name = (json as? JsonString)?.value ?: mismatch(json, type)
    return type.enumConstants.firstOrNull { (it as Enum<*>).name == name }
      ?: throw BridgeFailure(
        "${type.name} has no constant '$name' (it has ${type.enumConstants.joinToString { (it as Enum<*>).name }})"
      )
  }

  private fun decodeArray(
    json: JsonValue,
    type: Class<*>
  ): Any {
    val items = (json as? JsonArray)?.items ?: mismatch(json, type)
    val array = ReflectArray.newInstance(type.componentType, items.size)
    items.forEachIndexed { index, item -> ReflectArray.set(array, index, decode(item, type.componentType)) }
    return array
  }

  private fun decodeContainer(
    json: JsonValue,
    type: Class<*>
  ): Any? =
    when {
      json is JsonArray &&
        type.isAssignableFrom(
          ArrayList::class.java
        )
      -> {
        json.items.map { decode(it, Any::class.java) }
      }

      json is JsonArray && type.isAssignableFrom(LinkedHashSet::class.java) -> {
        json.items.mapTo(LinkedHashSet()) {
          decode(it, Any::class.java)
        }
      }

      json is JsonObject &&
        type.isAssignableFrom(
          LinkedHashMap::class.java
        )
      -> {
        json.members.mapValuesTo(LinkedHashMap()) {
          decode(it.value, Any::class.java)
        }
      }

      type == Any::class.java || type == Number::class.java -> {
        decodeNatural(json)
      }

      else -> {
        throw BridgeFailure("expected a handle of ${type.name}, got ${describe(json)}")
      }
    }

  private fun decodeMap(entries: JsonValue): Map<Any?, Any?> =
    entries.itemsOrEmpty().associateTo(LinkedHashMap()) { entry ->
      val pair = entry.itemsOrEmpty()
      decode(pair[0], Any::class.java) to decode(pair[1], Any::class.java)
    }

  private fun decodeNatural(json: JsonValue): Any? =
    when (json) {
      is JsonBoolean -> json.isTrue
      is JsonString -> json.value
      is JsonNumber -> Scalars.natural(json.value)
      is JsonArray -> json.items.map { decode(it, Any::class.java) }
      is JsonObject -> json.members.mapValues { decode(it.value, Any::class.java) }
      JsonNull -> null
    }
}

private fun mismatch(
  json: JsonValue,
  type: Class<*>
): Nothing = throw BridgeFailure("expected ${type.name}, got ${describe(json)}")

private fun describe(json: JsonValue) =
  json.javaClass.simpleName
    .removePrefix("Json")
    .lowercase()
