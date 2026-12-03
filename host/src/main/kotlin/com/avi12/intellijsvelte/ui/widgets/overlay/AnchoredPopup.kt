package com.avi12.intellijsvelte.ui.widgets.overlay

import com.intellij.ide.IdeEventQueue
import com.intellij.openapi.ui.popup.JBPopup
import com.intellij.openapi.ui.popup.JBPopupFactory
import com.intellij.ui.awt.RelativePoint
import java.awt.BorderLayout
import java.awt.Dimension
import java.awt.Point
import java.awt.Rectangle
import java.awt.event.MouseEvent
import javax.swing.JComponent
import javax.swing.JPanel
import javax.swing.SwingUtilities
import javax.swing.Timer
import kotlin.math.abs

/**
 * The IDE's popup around [content], kept beside [anchor] and inside its window while the content changes size. A
 * development server swaps a component for its new version by replacing the widgets: the popup that is open is then
 * handed to the widget that takes its place, which is found by where the anchor is, so it never closes.
 */
internal class AnchoredPopup(
  private val anchor: JComponent,
  private val onDismiss: () -> Unit
) {
  var content: JComponent? = null
    set(value) {
      field = value
      val shown = holder
      // A content that is gone for a moment (its component is being replaced) leaves the open popup as it is: the popup
      // closes when the app closes it, or when its widget is released and no other takes it
      val canShow = shown != null && value != null
      if (canShow) {
        shown.show(value)
      }
    }
  var placement = PopupPlacement.BOTTOM

  private var popup: JBPopup? = null
  private var holder: ContentHolder? = null
  private var anchorKey: Point? = null
  private var isClosing = false

  fun open() {
    val shown = content ?: return
    val isUnready = popup != null || !anchor.isShowing
    if (isUnready) {
      return
    }
    anchorKey = anchorBounds().location
    if (takeOver(shown)) {
      return
    }
    val created = ContentHolder(this)
    created.show(shown)
    holder = created
    popup =
      JBPopupFactory
        .getInstance()
        .createComponentPopupBuilder(created, created)
        .setRequestFocus(true)
        .setFocusable(true)
        .setCancelOnClickOutside(true)
        .setCancelKeyEnabled(true)
        .setCancelCallback { created.owner?.isCancelAllowed() ?: true }
        .createPopup()
    popups += this
    popup?.show(RelativePoint(locationFor(created.preferredSize)))
  }

  fun close() {
    val open = popup ?: return
    isClosing = true
    open.cancel()
    isClosing = false
    forget()
  }

  /** The widget is going away: its popup waits a moment for the one that replaces it, and closes if none does. */
  fun release() {
    val open = popup ?: return
    val shown = holder ?: return
    shown.owner = null
    forget()
    val wait =
      Timer(ADOPTION_WINDOW_MS) {
        orphans.remove(open)
        if (!open.isDisposed) {
          open.cancel()
        }
      }
    wait.isRepeats = false
    orphans[open] = Orphan(shown, anchorKey, wait)
    wait.start()
  }

  // A popup open at this anchor, left by a widget that was replaced, becomes this one's
  private fun takeOver(shown: JComponent): Boolean {
    val key = anchorKey ?: return false
    val taken =
      popups.firstOrNull { it !== this && it.popup != null && it.isBeside(key) }?.let { other ->
        val held = other.popup
        val shownHolder = other.holder
        other.forget()
        shownHolder?.owner = this
        held to shownHolder
      }
        ?: orphans.entries
          .firstOrNull { it.value.isBeside(key) }
          ?.let { (held, orphan) ->
            orphans.remove(held)
            orphan.wait.stop()
            orphan.holder.owner = this
            held to orphan.holder
          }
    val (held, shownHolder) = taken ?: return false
    popup = held
    holder = shownHolder
    popups += this
    shownHolder?.show(shown)
    // The new anchor is not laid out yet, so the popup is placed beside it once it is, a layout pass later
    SwingUtilities.invokeLater { SwingUtilities.invokeLater { refit() } }
    return true
  }

  private fun isBeside(key: Point) =
    anchorKey?.let { abs(it.x - key.x) <= SAME_PLACE && abs(it.y - key.y) <= SAME_PLACE } == true

  private fun forget() {
    popup = null
    holder = null
    popups -= this
  }

  // A press on the anchor is the anchor's: it closes the popup itself, which would otherwise open again
  private fun isCancelAllowed(): Boolean {
    if (isClosing) {
      return true
    }
    val press = IdeEventQueue.getInstance().trueCurrentEvent as? MouseEvent
    val isOnAnchor = press != null && anchor.isShowing && anchorBounds().contains(press.locationOnScreen)
    if (isOnAnchor) {
      return false
    }
    forget()
    onDismiss()
    return true
  }

  internal fun refit() {
    val open = popup ?: return
    val isMovable = !open.isDisposed && anchor.isShowing
    if (!isMovable) {
      return
    }
    open.pack(true, true)
    open.setLocation(locationFor(open.size))
  }

  private fun anchorBounds() = Rectangle(anchor.locationOnScreen, anchor.size)

  private fun locationFor(size: Dimension): Point {
    val bounds = anchorBounds()
    val window = SwingUtilities.getWindowAncestor(anchor)?.bounds ?: return Point(bounds.x, bounds.y + bounds.height)
    return popupLocation(bounds, size, window, placement)
  }
}

/** What the popup holds, which tells its [owner] once for every change of the size its content asks for. */
private class ContentHolder(
  var owner: AnchoredPopup?
) : JPanel(BorderLayout()) {
  private var fittedSize: Dimension? = null
  private var isScheduled = false

  fun show(content: JComponent) {
    removeAll()
    add(content, BorderLayout.CENTER)
    revalidate()
    repaint()
  }

  override fun invalidate() {
    super.invalidate()
    // The superclass invalidates while it is still being built, before there is a content to measure
    val isIdle = componentCount > 0 && !isScheduled
    if (!isIdle) {
      return
    }
    isScheduled = true
    SwingUtilities.invokeLater {
      isScheduled = false
      val wanted = preferredSize
      val former = fittedSize
      fittedSize = wanted
      val isResized = former != null && former != wanted
      if (isResized) {
        owner?.refit()
      }
    }
  }
}

/** An open popup whose widget is gone, held for [wait] in case a new widget takes it. */
private class Orphan(
  val holder: ContentHolder,
  private val key: Point?,
  val wait: Timer
) {
  fun isBeside(other: Point) =
    key?.let { abs(it.x - other.x) <= SAME_PLACE && abs(it.y - other.y) <= SAME_PLACE } == true
}

private val popups = mutableListOf<AnchoredPopup>()
private val orphans = HashMap<JBPopup, Orphan>()
private const val ADOPTION_WINDOW_MS = 600
private const val SAME_PLACE = 3
