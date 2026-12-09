package com.avi12.intellijsvelte.dev.hot

import java.lang.invoke.MethodHandle
import java.lang.invoke.MethodHandles
import java.lang.invoke.MethodType
import java.util.Base64
import java.util.concurrent.ConcurrentHashMap

/** The statements of a class that the rewrite moved out of its constructor, by owner and then by the text that holds one. */
private val STATEMENTS =
  object : ClassValue<ConcurrentHashMap<String, MethodHandle>>() {
    override fun computeValue(type: Class<*>) = ConcurrentHashMap<String, MethodHandle>()
  }

/**
 * Runs a statement the rewrite moved out of a constructor (`tooling/crates/host-hot/src/jvm/classes/fields/initial`).
 * It is a hidden nest mate of the owner, so it may use whatever the constructor could, and is defined once however many
 * objects run it.
 */
internal object HotPayloads {
  /** Runs the statement `payload` holds on [target], which is none for a statement of a class's own. */
  fun run(
    lookup: MethodHandles.Lookup,
    owner: Class<*>,
    payload: String,
    target: Any?
  ) {
    STATEMENTS.get(owner).computeIfAbsent(payload) { define(lookup, owner, it) }.invokeWithArguments(target)
  }

  private fun define(
    lookup: MethodHandles.Lookup,
    owner: Class<*>,
    payload: String
  ): MethodHandle {
    val inside = MethodHandles.privateLookupIn(owner, lookup)
    val hidden =
      inside.defineHiddenClass(Base64.getDecoder().decode(payload), true, MethodHandles.Lookup.ClassOption.NESTMATE)
    return hidden.findStatic(hidden.lookupClass(), "run", MethodType.methodType(Void.TYPE, owner))
  }
}
