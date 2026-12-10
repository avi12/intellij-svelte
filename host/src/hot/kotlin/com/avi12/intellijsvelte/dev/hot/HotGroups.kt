package com.avi12.intellijsvelte.dev.hot

import java.lang.invoke.MethodHandles
import java.lang.invoke.VarHandle
import java.util.Collections
import java.util.IdentityHashMap
import java.util.logging.Level
import java.util.logging.Logger

/** The name of the field the rewrite adds to each class. */
private const val STATE_FIELD = "\$\$hot"

/** What `begin` answers for an object that has kept nothing yet. */
private const val GROUP_MARK = "\$\$hot\$g"
private const val IS_NEW = 1
private const val IS_OLD = 0

private val STATES =
  object : ClassValue<VarHandle>() {
    override fun computeValue(type: Class<*>): VarHandle =
      MethodHandles.privateLookupIn(type, MethodHandles.lookup()).findVarHandle(type, STATE_FIELD, HotState::class.java)
  }

/** The objects whose statements this thread is running now. */
private val SETTLING =
  ThreadLocal.withInitial { Collections.newSetFromMap(IdentityHashMap<Any, Boolean>()) }

private val log = Logger.getLogger(HotGroups::class.java.name)

/** The class a group belongs to: a group is named for it, `Owner$$hot$g<hash>`. */
private fun ownerOf(lookup: MethodHandles.Lookup): Class<*> {
  val group = lookup.lookupClass()
  return Class.forName(group.name.substringBefore(GROUP_MARK), false, group.classLoader)
}

/**
 * The statements a constructor gained (`tooling/crates/host-hot/src/jvm/classes/fields/groups.rs`). The constructor runs
 * each where it stood, through `force`. An object made before the statement was there has not, so the wake after the swap
 * (`HotInstances`), or the first use of one of its fields, runs it, once: `begin` says whether the object has kept
 * anything yet. One that has not is being made by a constructor that has the statement, so its groups are only marked.
 *
 * Each group is a cell of its own in the object's state, which is how an object, and a clone of it, knows it ran.
 */
object HotGroups {
  /** Whether the object of [owner] keeps nothing yet: a constructor that runs every group is making it. */
  @JvmStatic
  fun begin(
    target: Any,
    owner: Class<*>
  ): Int {
    val isEmpty = STATES.get(owner).getVolatile(target) == null
    if (isEmpty) {
      return IS_NEW
    }
    return IS_OLD
  }

  /** Runs the group's statement on an object that lived before it, unless it ran, or marks it for a new one. */
  @JvmStatic
  fun settle(
    target: Any,
    slot: HotSlot<*>,
    payload: String,
    wasNew: Int,
    lookup: MethodHandles.Lookup
  ) {
    val isDone = slot.getBits(target, null) != 0L
    if (isDone) {
      return
    }
    val isNew = wasNew == IS_NEW
    if (isNew) {
      slot.setBits(target, 1L)
      return
    }
    // A statement that uses a field of its object is not the moment to run the next one
    val running = SETTLING.get()
    if (!running.add(target)) {
      return
    }
    // The wake on the UI thread and a first use on another may both get here: one takes the statement
    val isTaken =
      synchronized(slot) {
        val isFree = slot.getBits(target, null) == 0L
        if (isFree) {
          slot.setBits(target, 1L)
        }
        !isFree
      }
    if (isTaken) {
      running.remove(target)
      return
    }
    val owner = ownerOf(lookup)
    runCatching { HotPayloads.run(lookup, owner, payload, target) }
      .onFailure {
        log.log(Level.WARNING, "A statement of the constructor of ${owner.name} failed on an object made before it", it)
      }
    running.remove(target)
  }

  /** Runs the group's statement where a constructor has it. */
  @JvmStatic
  fun force(
    target: Any,
    slot: HotSlot<*>,
    payload: String,
    lookup: MethodHandles.Lookup
  ) {
    HotPayloads.run(lookup, ownerOf(lookup), payload, target)
    slot.setBits(target, 1L)
  }
}
