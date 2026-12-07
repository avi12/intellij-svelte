package com.avi12.intellijsvelte.dev.hot

/**
 * The fields of one object, for one class of its hierarchy: what a development run keeps in the single field its
 * rewrite leaves (`tooling/crates/host-hot/src/jvm/classes/fields.rs`). A cell is found by the slot that owns it.
 */
class HotState {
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
}
