package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.style.box.BoxPaint
import com.avi12.intellijsvelte.ui.style.effects.Effects
import java.awt.Component
import java.awt.Graphics
import java.awt.Insets
import javax.swing.JComponent
import javax.swing.border.AbstractBorder

private const val KEEPS_ROOM = "intellij-svelte.keepsRoom"

/** Whether a component that does not show keeps its place in its panel (`visibility: hidden`). */
internal var JComponent.isKeepingRoom: Boolean
  get() = getClientProperty(KEEPS_ROOM) == true
  set(value) = putClientProperty(KEEPS_ROOM, true.takeIf { value })

/**
 * Which elements show. An element that is only `visibility: hidden` keeps its room, and shows without its own box when
 * something in it is visible again, as on the web.
 */
internal object Showing {
  /** Shows or hides the element, what its `content-visibility` skips, and the hidden panels around it. */
  fun update(node: UiNode) {
    show(node)
    updateAround(node)
  }

  /**
   * As [update], for an element whose children are other ones now. It touches no component that a style does not hide:
   * tabs, and a closed drawer, show and hide their children themselves.
   */
  fun updateAround(node: UiNode) {
    val isSkipping = node.style.box.containment.isContentHidden
    val isChanged = isSkipping || node.component.isSkipping
    node.component.isSkipping = isSkipping
    if (isChanged) {
      node.children.forEach(::show)
    }
    generateSequence(node) { it.parent }.takeWhile { it.style.box.isInvisible }.forEach(::show)
  }

  private fun show(node: UiNode) {
    val isSkipped =
      node.parent
        ?.style
        ?.box
        ?.containment
        ?.isContentHidden == true
    val isWanted = isWanted(node) && !isSkipped
    val isShown = isWanted && isSeen(node)
    node.component.isKeepingRoom = isWanted && !isShown
    node.component.isVisible = isShown
  }

  // A picture or an input is nothing without its box, so on the web `display: contents` takes it away
  private fun isWanted(node: UiNode): Boolean {
    val isGone = node.style.display == Display.CONTENTS && node.tag !in SHOWN_WITHOUT_BOX
    return node.isVisibleAttribute && !node.style.isHidden && !isGone
  }

  private fun isSeen(node: UiNode): Boolean =
    !node.style.box.isInvisible || node.children.any { isWanted(it) && isSeen(it) }

  /** The style the element is painted by: one that has no box of its own, or whose box is hidden, paints none. */
  fun painted(node: UiNode): Style {
    val style = node.style
    return when {
      style.display == Display.CONTENTS -> {
        style.copy(
          padding = Edges(),
          backgroundColor = null,
          appearance = Appearance(),
          effects = Effects(),
          box = style.box.copy(padding = BoxStyle().padding)
        )
      }

      isUnpainted(node) -> {
        style.copy(backgroundColor = null, effects = unpainted(style.effects))
      }

      else -> {
        style
      }
    }
  }

  // What is in the box moves and fades with it all the same
  private fun unpainted(effects: Effects) =
    effects.copy(
      boxShadows = emptyList(),
      outline = null,
      backgrounds = emptyList(),
      box = BoxPaint(borders = effects.box.borders)
    )

  private fun isUnpainted(node: UiNode): Boolean {
    val table = node.style.box.table
    val isEmptyCell = node.style.display == Display.TABLE_CELL && node.children.isEmpty()
    return node.style.box.isInvisible || (isEmptyCell && table.isEmptyHidden && !table.isCollapsed)
  }

  /** Leaves an element without a box its border's room alone; one that shows again is as opaque as it was. */
  fun bare(node: UiNode) {
    val component = node.component
    val isBare = node.style.display == Display.CONTENTS || isUnpainted(node)
    if (isBare) {
      component.isOpaque = false
      component.border = component.border?.getBorderInsets(component)?.let(::BlankBorder)
    } else if (component.isBare) {
      component.isOpaque = node.look.isOpaque || node.style.backgroundColor != null
    }
    component.isBare = isBare
  }
}

private val SHOWN_WITHOUT_BOX = setOf(Tag.PANEL, Tag.LABEL, Tag.LINK, Tag.BUTTON)
private const val IS_BARE = "intellij-svelte.isBare"
private const val IS_SKIPPING = "intellij-svelte.isSkippingContent"

private var JComponent.isSkipping: Boolean
  get() = getClientProperty(IS_SKIPPING) == true
  set(value) = putClientProperty(IS_SKIPPING, true.takeIf { value })

private var JComponent.isBare: Boolean
  get() = getClientProperty(IS_BARE) == true
  set(value) = putClientProperty(IS_BARE, true.takeIf { value })

/** The room of a border that is not painted. */
private class BlankBorder(
  private val room: Insets
) : AbstractBorder() {
  override fun getBorderInsets(
    c: Component?,
    insets: Insets
  ): Insets = insets.apply { set(room.top, room.left, room.bottom, room.right) }

  override fun paintBorder(
    c: Component?,
    g: Graphics?,
    x: Int,
    y: Int,
    width: Int,
    height: Int
  ) = Unit
}
