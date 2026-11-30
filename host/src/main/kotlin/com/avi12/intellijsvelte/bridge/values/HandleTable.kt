package com.avi12.intellijsvelte.bridge.values

import com.avi12.intellijsvelte.bridge.BridgeFailure
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

/** The objects the app holds by number: each stays until the app lets go of it or the session ends. */
internal class HandleTable {
  private val objects = ConcurrentHashMap<Int, Any>()
  private val nextId = AtomicInteger(1)

  val size: Int
    get() = objects.size

  fun put(value: Any): Int {
    val id = nextId.getAndIncrement()
    objects[id] = value
    return id
  }

  fun get(id: Int): Any = objects[id] ?: throw BridgeFailure("handle $id was released or never existed")

  fun release(ids: Collection<Int>) = ids.forEach { objects.remove(it) }

  fun clear() = objects.clear()
}
