package com.avi12.intellijsvelte.ui.interaction.resize

import com.avi12.intellijsvelte.ui.style.Resizing
import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.openapi.Disposable
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.wm.IdeGlassPane
import com.intellij.openapi.wm.IdeGlassPaneUtil
import com.intellij.ui.scale.JBUIScale
import com.intellij.util.ui.JBUI
import java.awt.Cursor
import java.awt.Dimension
import java.awt.Point
import java.awt.Rectangle
import java.awt.event.HierarchyListener
import java.awt.event.MouseAdapter
import java.awt.event.MouseEvent
import javax.swing.JComponent
import javax.swing.SwingUtilities
import kotlin.math.roundToInt

/** The side of the corner the user drags. */
internal const val GRIP = 14

/**
 * `resize`: lets the user drag the corner of a component. What is inside lies over the corner, so the presses there are
 * taken before Swing hands them out, as the dividers of the IDE's tool windows do.
 */
internal class Resizer(
  private val component: JComponent,
  private val onResized: () -> Unit
) : MouseAdapter() {
  var size = UserSize()
    private set

  /** Null when the style no longer lets the user resize; what the user dragged stays, as on the web. */
  var ways: Resizing? = null
    private set
  private var style = Style()
  private var pane: IdeGlassPane? = null
  private var watching: Disposable? = null
  private var pressedAt: Point? = null
  private var sizeAtPress = Dimension()

  init {
    component.addHierarchyListener(HierarchyListener { watch() })
  }

  fun restyle(next: Style) {
    style = next
    ways = next.interaction.resizing
    watch()
  }

  private fun watch() {
    val isWanted = component.isShowing && ways != null
    val isUnchanged = isWanted == (watching != null)
    if (isUnchanged) {
      return
    }
    watching?.let(Disposer::dispose)
    watching = null
    pressedAt = null
    // A component of a window that is not the IDE's has no pane to ask
    pane = component.takeIf { isWanted }?.let { runCatching { IdeGlassPaneUtil.find(it) }.getOrNull() }
    val found = pane ?: return
    val lifetime = Disposer.newDisposable("intellij-svelte resize")
    found.addMousePreprocessor(this, lifetime)
    found.addMouseMotionPreprocessor(this, lifetime)
    watching = lifetime
  }

  override fun mouseMoved(event: MouseEvent) {
    pane?.setCursor(CURSORS[ways].takeIf { isOnGrip(event) }, this)
  }

  override fun mousePressed(event: MouseEvent) {
    val isPressed = SwingUtilities.isLeftMouseButton(event) && isOnGrip(event)
    if (isPressed) {
      pressedAt = event.locationOnScreen
      sizeAtPress = Dimension(unscaled(component.width), unscaled(component.height))
      event.consume()
    }
  }

  override fun mouseDragged(event: MouseEvent) {
    val start = pressedAt ?: return
    val moved = Point(unscaled(event.xOnScreen - start.x), unscaled(event.yOnScreen - start.y))
    val next = size.dragged(sizeAtPress, moved, ways ?: return, style)
    val isChanged = next != size
    if (isChanged) {
      size = next
      onResized()
    }
    event.consume()
  }

  override fun mouseReleased(event: MouseEvent) {
    val isDragging = pressedAt != null
    if (isDragging) {
      pressedAt = null
      event.consume()
    }
  }

  private fun isOnGrip(event: MouseEvent): Boolean {
    val place = SwingUtilities.convertPoint(event.component, event.point, component)
    val grip = JBUI.scale(GRIP)
    val corner = Rectangle(component.width - grip, component.height - grip, grip, grip)
    if (!corner.contains(place)) {
      return false
    }
    // Something else of the window may lie over the corner
    val top = SwingUtilities.getDeepestComponentAt(event.component, event.x, event.y)
    return top == null || SwingUtilities.isDescendingFrom(top, component)
  }

  private fun unscaled(pixels: Int) = (pixels / JBUIScale.scale(1f)).roundToInt()

  private companion object {
    val CURSORS =
      mapOf(
        Resizing.BOTH to Cursor.getPredefinedCursor(Cursor.SE_RESIZE_CURSOR),
        Resizing.HORIZONTAL to Cursor.getPredefinedCursor(Cursor.E_RESIZE_CURSOR),
        Resizing.VERTICAL to Cursor.getPredefinedCursor(Cursor.S_RESIZE_CURSOR)
      )
  }
}
