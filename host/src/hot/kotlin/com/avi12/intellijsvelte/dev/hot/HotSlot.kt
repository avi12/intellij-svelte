package com.avi12.intellijsvelte.dev.hot

import java.lang.invoke.MethodHandles
import java.lang.invoke.MethodType
import java.lang.invoke.VarHandle
import java.util.Base64

/** What a static field keeps, by the class that declares it: the class itself is the target of its slots. */
private val STATIC_STATES =
  object : ClassValue<HotState>() {
    override fun computeValue(type: Class<*>): HotState = HotState(type)
  }

/** The name of the field the rewrite adds to each class. */
private const val STATE_FIELD = "\$\$hot"

/**
 * One field of one class, typed by its class token. The generated accessor of the field holds one and calls it for
 * every read and write.
 *
 * [initial], where a read takes it, is a class that gives an object its first value: the field was added after the
 * object was made. A static field's target is its class, and its value is given on the first read. It runs on the object's first read, as a nest mate of the owner, and so may use what the
 * constructor it was taken from could.
 */
class HotSlot<T : Any>(
  /** The accessor's own, whose module the owner's is: the way to the owner's private members. */
  private val lookup: MethodHandles.Lookup,
  private val owner: Class<*>,
  private val type: Class<T>,
  private val name: String
) {
  private val inside: MethodHandles.Lookup by lazy { MethodHandles.privateLookupIn(owner, lookup) }

  private val state: VarHandle by lazy { inside.findVarHandle(owner, STATE_FIELD, HotState::class.java) }

  /** What the field holds on `target`, made first if the object has none and `initial` can make it. */
  fun get(
    target: Any,
    initial: String?
  ): T? = type.cast(cell(target, initial)?.reference)

  /** Stores a reference in the field of `target`. */
  fun set(
    target: Any,
    value: Any?
  ) {
    stateOf(target).findOrAdd(this).reference = value
  }

  /** The bits of a primitive, which reading it this way never boxes. */
  fun getBits(
    target: Any,
    initial: String?
  ): Long = cell(target, initial)?.bits ?: 0L

  /** Stores the bits of a primitive in the field of `target`. */
  fun setBits(
    target: Any,
    bits: Long
  ) {
    stateOf(target).findOrAdd(this).bits = bits
  }

  private fun stateOf(target: Any): HotState {
    if (target is Class<*>) {
      return STATIC_STATES.get(target)
    }
    val found = state.getVolatile(target) as HotState?
    val isOwn = found != null && found.owner === target
    if (isOwn) {
      return found
    }
    state.compareAndSet(target, found, found?.copyFor(target) ?: HotState(target))
    return state.getVolatile(target) as HotState
  }

  private fun cell(
    target: Any,
    initial: String?
  ): HotCell? {
    val held = stateOf(target)
    val found = held.find(this)
    val isSettled = found != null || initial == null
    if (isSettled) {
      return found
    }
    return synchronized(held) {
      held.find(this) ?: make(target, held, initial)
    }
  }

  /** A value that reads itself while it is made sees what a field not yet set holds. */
  private fun make(
    target: Any,
    held: HotState,
    initial: String
  ): HotCell? {
    if (!held.making.add(this)) {
      return null
    }
    try {
      run(target, initial)
    } finally {
      held.making.remove(this)
    }
    return held.find(this)
  }

  private fun run(
    target: Any,
    initial: String
  ) {
    val hidden =
      inside.defineHiddenClass(Base64.getDecoder().decode(initial), true, MethodHandles.Lookup.ClassOption.NESTMATE)
    // A class's own field is given its value by a statement that needs no object
    val argument = target.takeUnless { it is Class<*> }
    hidden
      .findStatic(hidden.lookupClass(), "run", MethodType.methodType(Void.TYPE, owner))
      .invokeWithArguments(argument)
  }

  override fun toString(): String = "${owner.name}.$name"
}
