package com.avi12.intellijsvelte.embeds

import com.avi12.intellijsvelte.documents.LINES_ABOVE_START
import com.intellij.openapi.Disposable
import com.intellij.openapi.editor.ex.EditorEx
import com.intellij.openapi.editor.ex.util.EditorUtil
import com.intellij.openapi.util.Disposer
import java.awt.BorderLayout
import java.awt.Dimension
import java.awt.Rectangle
import java.awt.event.ComponentAdapter
import java.awt.event.ComponentEvent
import java.awt.event.HierarchyBoundsAdapter
import java.awt.event.HierarchyEvent
import javax.swing.JComponent
import javax.swing.JPanel
import javax.swing.SwingUtilities
import kotlin.math.roundToInt

/** The share of the visible height a card keeps when the code it is about leaves it less, so it stays usable. */
private const val LEAST_SHARE_OF_VISIBLE = 1.0 / 3

/**
 * An embed that stays in view, like `position: sticky`: the editor makes room for it between the lines (the slot,
 * as tall as the card), and the card itself floats over the editor, in its slot while that is in view and held at
 * the top or bottom edge of the visible area while it is not.
 *
 * The code the embed is about gets the room first: the card is as tall as its content, up to what those lines leave
 * of the visible area, and scrolls its content beyond that. With no such lines, only the visible area caps it.
 */
internal class StickyEmbed(
  content: JComponent
) {
  private val card = Card(content)
  private var attached: Disposable? = null
  private var host: EditorEx? = null
  private var keptLines: IntRange? = null

  /** What the editor's block holds: it takes the card's room and shows nothing. */
  val slot: JComponent = Slot()

  /**
   * Floats the content over this editor, following its scrolling and the slot. `linesInView` are the lines (from
   * zero) of the code the embed is about, which the card leaves room for.
   */
  fun attach(
    editor: EditorEx,
    linesInView: IntRange? = null
  ) {
    detach()
    host = editor
    keptLines = linesInView
    val disposable = Disposer.newDisposable("sticky embed")
    EditorUtil.disposeWithEditor(editor, disposable)
    card.background = editor.backgroundColor
    editor.contentComponent.add(card, 0)
    editor.scrollingModel.addVisibleAreaListener({ place(editor) }, disposable)
    val onSlotMoved =
      object : HierarchyBoundsAdapter() {
        override fun ancestorMoved(event: HierarchyEvent) = queuePlace(editor)

        override fun ancestorResized(event: HierarchyEvent) = queuePlace(editor)
      }
    val onSlotResized =
      object : ComponentAdapter() {
        override fun componentMoved(event: ComponentEvent) = queuePlace(editor)

        override fun componentResized(event: ComponentEvent) = queuePlace(editor)
      }
    slot.addHierarchyBoundsListener(onSlotMoved)
    slot.addComponentListener(onSlotResized)
    Disposer.register(disposable) {
      host = null
      slot.removeHierarchyBoundsListener(onSlotMoved)
      slot.removeComponentListener(onSlotResized)
      editor.contentComponent.remove(card)
      editor.contentComponent.repaint()
    }
    attached = disposable
    queuePlace(editor)
  }

  fun detach() {
    attached?.let(Disposer::dispose)
    attached = null
  }

  private fun queuePlace(editor: EditorEx) = SwingUtilities.invokeLater { place(editor) }

  private fun place(editor: EditorEx) {
    val isInEditor = SwingUtilities.isDescendingFrom(slot, editor.contentComponent)
    card.isVisible = isInEditor
    if (!isInEditor) {
      return
    }
    val spot = SwingUtilities.convertPoint(slot, 0, 0, editor.contentComponent)
    val visible = editor.scrollingModel.visibleArea
    val height = cardHeight()
    val isSlotStale = slot.height != height
    if (isSlotStale) {
      slot.revalidate()
    }
    val lowest = maxOf(visible.y, visible.y + visible.height - coveredAtBottom(editor) - height)
    // As wide as what is on screen, and never scrolled sideways with the code
    val width = visible.width - editor.scrollPane.verticalScrollBar.width
    val bounds = Rectangle(visible.x, spot.y.coerceIn(visible.y, lowest), width, height)
    val isLayoutStale = card.bounds != bounds || !card.isValid
    if (isLayoutStale) {
      card.bounds = bounds
      card.revalidate()
      card.repaint()
    }
  }

  /** The content's height, capped to the room the editor has for the card right now. */
  private fun cardHeight(): Int {
    val wanted = card.preferredSize.height
    val editor = host ?: return wanted
    val visibleHeight = editor.scrollingModel.visibleArea.height
    val isOffScreen = visibleHeight <= 0
    if (isOffScreen) {
      return wanted
    }
    val room = visibleHeight - coveredAtBottom(editor)
    val lines = keptLines ?: return minOf(wanted, room)
    val left = room - pixelHeightOf(editor, lines) - LINES_ABOVE_START * editor.lineHeight
    val least = (visibleHeight * LEAST_SHARE_OF_VISIBLE).roundToInt()
    return minOf(wanted, maxOf(left, least))
  }

  /**
   * The horizontal scroll bar lies over the bottom of what is visible. The card stays clear of it by a line of code,
   * so the bar reads as the editor's and not the card's.
   */
  private fun coveredAtBottom(editor: EditorEx): Int {
    val bar = editor.scrollPane.horizontalScrollBar
    return if (bar.isVisible) {
      bar.height + editor.lineHeight
    } else {
      0
    }
  }

  /** From the top of the first line to the bottom of the last, as the editor shows them (wrapped or folded). */
  private fun pixelHeightOf(
    editor: EditorEx,
    lines: IntRange
  ): Int {
    val document = editor.document
    val last = lines.last.coerceIn(0, maxOf(0, document.lineCount - 1))
    val first = lines.first.coerceIn(0, last)
    val top = editor.offsetToXY(document.getLineStartOffset(first)).y
    val bottom = editor.offsetToXY(document.getLineEndOffset(last)).y + editor.lineHeight
    return bottom - top
  }

  private inner class Slot : JPanel() {
    init {
      isOpaque = false
    }

    override fun getPreferredSize() = Dimension(0, cardHeight())
  }

  /** Opaque, so the code it floats over does not show through; its height changes are the slot's too. */
  private inner class Card(
    content: JComponent
  ) : JPanel(BorderLayout()) {
    init {
      add(content, BorderLayout.CENTER)
    }

    override fun invalidate() {
      super.invalidate()
      val isHeightStale = slot.height != cardHeight()
      if (isHeightStale) {
        slot.revalidate()
      }
    }
  }
}
