package com.avi12.intellijsvelte.customeditor

/** What the ledger knows of a tab's surface: its file and its editor. */
internal interface LedgerTab {
  val file: Any
  val name: String
}

/**
 * The surfaces of a project's tabs. The app's component lives as long as its surface, so a surface whose editor the
 * IDE disposes only to build it again is held here for the new editor to take, and the component keeps its state.
 */
internal class TabLedger<Tab : LedgerTab> {
  private val shown = mutableListOf<Tab>()
  private val held = mutableListOf<Tab>()

  fun add(tab: Tab) {
    shown.add(tab)
  }

  /** The held surface a new editor of [name] over [file] goes on with, if there is one. */
  fun take(
    file: Any,
    name: String
  ): Tab? {
    val found = held.firstOrNull { it.file == file && it.name == name } ?: return null
    held.remove(found)
    shown.add(found)
    return found
  }

  /** Whether the IDE is closing [file] because one of its editors' providers is not among the [registered]. */
  fun isWithdrawing(
    file: Any,
    registered: Set<String>
  ): Boolean = (shown + held).any { it.file == file && it.name !in registered }

  /** An editor was disposed: its surface is held when [isRebuilt], and is the caller's to close otherwise. */
  fun release(
    tab: Tab,
    isRebuilt: Boolean
  ) {
    shown.remove(tab)
    if (isRebuilt) {
      held.add(tab)
    }
  }

  /** The held surfaces of [file] no editor will take, for the caller to close. */
  fun drop(
    file: Any,
    isWanted: (name: String) -> Boolean
  ): List<Tab> {
    val dropped = held.filter { it.file == file && !isWanted(it.name) }
    held.removeAll(dropped)
    return dropped
  }
}
