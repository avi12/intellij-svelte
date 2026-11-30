package com.avi12.intellijsvelte.shims

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/**
 * Turns the app's answer into the value a platform method returns; null when the answer is not of the kind. The
 * generated classes name one per method (`src/extensions/shape-kotlin.ts` writes them from the answer's shape).
 */
internal fun interface ValueKind<Value : Any> {
  fun read(json: JsonValue): Value?

  companion object {
    val UNIT = ValueKind<Unit> { Unit }
    val BOOLEAN = ValueKind { json -> json.booleanOrNull() }
    val BYTE = ValueKind { json -> json.doubleOrNull()?.toInt()?.toByte() }
    val SHORT = ValueKind { json -> json.doubleOrNull()?.toInt()?.toShort() }
    val INT = ValueKind { json -> json.doubleOrNull()?.toInt() }
    val LONG = ValueKind { json -> json.doubleOrNull()?.toLong() }
    val FLOAT = ValueKind { json -> json.doubleOrNull()?.toFloat() }
    val DOUBLE = ValueKind { json -> json.doubleOrNull() }
    val TEXT = ValueKind { json -> json.stringOrNull() }
    val TEXT_ARRAY = ValueKind { json -> listOf(TEXT).read(json)?.toTypedArray() }

    fun <Item : Any> listOf(item: ValueKind<Item>) =
      ValueKind { json ->
        val items = (json as? JsonArray)?.items?.map { item.read(it) }
        items?.takeIf { values -> values.all { it != null } }?.filterNotNull()
      }

    /** An enum constant by its name: plain, or tagged as the bridge writes enums. */
    fun <Constant : Enum<Constant>> enumOf(valueOf: (String) -> Constant) =
      ValueKind { json ->
        val name = json.stringOrNull() ?: json.member(Field.ENUM_TAG).stringOrNull()
        name?.let { runCatching { valueOf(it) }.getOrNull() }
      }
  }
}
