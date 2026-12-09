package com.avi12.intellijsvelte.dev.hot

/**
 * The fields of one object, for one class of its hierarchy: what a development run keeps in the single field its
 * rewrite leaves (`tooling/crates/host-hot/src/jvm/classes/fields.rs`). A cell is found by the slot that owns it.
 */
class HotState(
  /**
   * The object these fields are of. `Object.clone()` copies the one field that holds them, so a copy finds another
   * object's state and takes its own before it reads or writes.
   */
  internal val owner: Any
) {
  /** Replaced whole when it grows, so a reader needs no lock. */
  @Volatile
  private var cells = arrayOf<HotCell>()

  /** The slots whose first value is being made on this object. */
  internal val making = mutableSetOf<HotSlot<*>>()

  internal fun find(slot: HotSlot<*>): HotCell? {
    for (cell in cells) {
      val isWanted = cell.slot === slot
      if (isWanted) {
        return cell
      }
    }
    return null
  }

  /** The same values for a clone of [owner]: a shallow copy, as `Object.clone()` makes of fields. */
  internal fun copyFor(clone: Any): HotState {
    val copy = HotState(clone)
    copy.cells = Array(cells.size) { cells[it].copy() }
    return copy
  }

  internal fun findOrAdd(slot: HotSlot<*>): HotCell =
    find(slot) ?: synchronized(this) {
      find(slot) ?: HotCell(slot).also { cells += it }
    }
}

/** One field's value. Both are volatile: no weaker than what a `final` or `@Volatile` field promised. */
internal class HotCell(
  val slot: HotSlot<*>
) {
  @Volatile
  var reference: Any? = null

  @Volatile
  var bits = 0L

  fun copy(): HotCell =
    HotCell(slot).also {
      it.reference = reference
      it.bits = bits
    }
}
