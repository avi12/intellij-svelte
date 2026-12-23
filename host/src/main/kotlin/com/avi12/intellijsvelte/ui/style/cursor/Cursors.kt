package com.avi12.intellijsvelte.ui.style.cursor

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.Tag
import java.awt.Component
import java.awt.Container
import java.awt.Cursor
import javax.swing.JComponent

/**
 * The cursor of every component the host makes. Swing hands a component without a cursor its parent's, and the
 * parent of an embed is the editor with its text cursor, so every component gets its own: the one its kind has
 * (`auto`), or the one a stylesheet asked for.
 */
internal object Cursors {
  private val textInputs = setOf(Tag.TEXT_FIELD, Tag.PASSWORD_FIELD, Tag.NUMBER_FIELD, Tag.TEXT_AREA)
  private const val OWNED = "intellijSvelte.cursorOwned"
  private const val SELF_MANAGED = "intellijSvelte.cursorSelfManaged"

  /** Keeps [apply] out of [component] and its parts: a browser sets the cursor its page asks for itself. */
  fun leaveTo(component: JComponent) {
    component.putClientProperty(SELF_MANAGED, true)
  }

  /** What `cursor: auto` is on a component of [tag]: a hand over a link, the text cursor over an input, an arrow. */
  fun defaultOf(tag: String) =
    when (tag) {
      Tag.LINK -> CursorKind.POINTER
      in textInputs -> CursorKind.TEXT
      else -> CursorKind.DEFAULT
    }

  /** The kind a component of [tag] shows when its style says [requested]; `null` is `auto`. */
  fun resolve(
    tag: String,
    requested: CursorKind?
  ) = requested ?: defaultOf(tag)

  /**
   * The keyword of a `cursor` value, which ends it when pictures come first; `auto` and anything unknown are `null`.
   */
  fun parse(value: JsonValue): CursorKind? {
    val keyword = value.stringOrNull() ?: value.itemsOrEmpty().lastOrNull()?.stringOrNull()
    return CursorKind.entries.firstOrNull { it.wireName == keyword }
  }

  /** The system's cursor for [kind]: AWT's own, or a drawn one where it has nothing like it. */
  fun of(kind: CursorKind): Cursor = CustomCursors.of(kind) ?: Cursor.getPredefinedCursor(kind.awtType)

  /**
   * Gives [root] the cursor of [kind], and every part inside it that has none of its own (the editor of a number
   * field, the view of a scroll pane); a part this set before gets the new one, a part with its own keeps it.
   */
  fun apply(
    root: JComponent,
    kind: CursorKind
  ) = apply(root, of(kind))

  /** As the other one, with a [cursor] made already. */
  fun apply(
    root: JComponent,
    cursor: Cursor
  ) {
    root.cursor = cursor
    // Its own from now on, though a parent may have given it one before
    root.putClientProperty(OWNED, null)
    inherit(root, root.cursor)
  }

  private fun inherit(
    parent: Container,
    cursor: Cursor
  ) {
    for (child in parent.components) {
      val isLeftAlone = (child as? JComponent)?.getClientProperty(SELF_MANAGED) == true || !child.isOwnedOrUnset()
      if (isLeftAlone) {
        continue
      }
      child.cursor = cursor
      (child as? JComponent)?.putClientProperty(OWNED, true)
      if (child is Container) {
        inherit(child, cursor)
      }
    }
  }

  private fun Component.isOwnedOrUnset() = !isCursorSet || (this as? JComponent)?.getClientProperty(OWNED) == true
}
