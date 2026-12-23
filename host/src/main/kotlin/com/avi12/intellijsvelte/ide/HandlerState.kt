package com.avi12.intellijsvelte.ide

import java.util.concurrent.ConcurrentHashMap

/**
 * What the handlers of a project hold beyond one call: what is open, what runs, what they listen to. It is made once and
 * outlives the handlers, which a development run makes again after it swapped code in, as those made before may be the
 * old code's. So an area that keeps anything makes it through here, with whatever takes it away again.
 */
internal class HandlerState {
  private val kept = ConcurrentHashMap<Class<*>, Any>()
  private val begun = ConcurrentHashMap.newKeySet<String>()

  /** The one [Kept] of the project: [make] runs the first time only. */
  inline fun <reified Kept : Any> keep(noinline make: () -> Kept): Kept = keep(Kept::class.java, make)

  fun <Kept : Any> keep(
    type: Class<Kept>,
    make: () -> Kept
  ): Kept = type.cast(kept.computeIfAbsent(type) { make() })

  /** Runs [begin] the first time [area] asks: for what an area starts and nothing refers to again, such as a listener. */
  fun once(
    area: String,
    begin: () -> Unit
  ) {
    val isFirst = begun.add(area)
    if (isFirst) {
      begin()
    }
  }
}
