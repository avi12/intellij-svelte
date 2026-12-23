package com.avi12.intellijsvelte.bridge.values

import com.avi12.intellijsvelte.bridge.BridgeFailure
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.wire.Field
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

/** The objects the app holds by number: each stays until the app lets go of it or the session ends. */
internal class HandleTable : HandleKeeper {
  private val objects = ConcurrentHashMap<Int, Any>()
  private val nextId = AtomicInteger(1)

  val size: Int
    get() = objects.size

  override fun put(value: Any): Int {
    val id = nextId.getAndIncrement()
    objects[id] = value
    return id
  }

  fun get(id: Int): Any = objects[id] ?: throw BridgeFailure("handle $id was released or never existed")

  /** The objects [json] names, under their numbers, still there when the app has let go of them. */
  fun keeping(json: JsonValue): HandleTable {
    val kept = HandleTable()
    idsIn(json).forEach { id -> objects[id]?.let { kept.objects[id] = it } }
    return kept
  }

  private fun idsIn(json: JsonValue): Sequence<Int> =
    when (json) {
      is JsonArray -> json.items.asSequence().flatMap(::idsIn)
      is JsonObject -> idsIn(json)
      else -> emptySequence()
    }

  private fun idsIn(json: JsonObject): Sequence<Int> {
    val own = listOfNotNull(json.member(Field.HANDLE_TAG).intOrNull())
    val nested = json.members.values.flatMap { idsIn(it).toList() }
    return (own + nested).asSequence()
  }

  fun release(ids: Collection<Int>) = ids.forEach { objects.remove(it) }

  fun clear() = objects.clear()
}
