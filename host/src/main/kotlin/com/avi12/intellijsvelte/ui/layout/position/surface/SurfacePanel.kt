package com.avi12.intellijsvelte.ui.layout.position.surface

import com.avi12.intellijsvelte.ui.paint.effects.EffectsPanel
import java.awt.Component
import java.awt.Dimension
import java.awt.event.HierarchyEvent
import java.awt.event.HierarchyListener
import javax.swing.JComponent
import javax.swing.JViewport
import javax.swing.event.ChangeEvent
import javax.swing.event.ChangeListener

/**
 * A place of the IDE that shows the app: its content, and over it the elements `position: fixed` and anchors put
 * anywhere in it ([TopLayer]).
 */
internal class SurfacePanel :
  EffectsPanel(null),
  HierarchyListener,
  ChangeListener {
  val layer = TopLayer()
  private var viewport: JViewport? = null

  var content: JComponent? = null
    set(value) {
      val isSame = field === value
      if (isSame) {
        return
      }
      field?.let(::remove)
      field = value
      value?.let(::add)
      revalidate()
      repaint()
    }

  init {
    add(layer)
    addHierarchyListener(this)
  }

  /** The components of the markup: what the layer shows is found where it was written. */
  fun inMarkup(): List<Component> = listOfNotNull(content)

  override fun doLayout() = components.forEach { it.setBounds(0, 0, width, height) }

  // What is over the content is placed by it, so it goes last
  override fun validateTree() {
    super.validateTree()
    layer.arrange()
  }

  override fun getPreferredSize(): Dimension =
    content?.preferredSize?.takeUnless { isPreferredSizeSet } ?: super.getPreferredSize()

  override fun getMinimumSize(): Dimension =
    content?.minimumSize?.takeUnless { isMinimumSizeSet } ?: super.getMinimumSize()

  override fun isOptimizedDrawingEnabled() = layer.componentCount == 0

  // A page the IDE scrolls is seen through a viewport, and `fixed` stays put in that
  override fun hierarchyChanged(event: HierarchyEvent) {
    val next = parent as? JViewport
    val isSame = next === viewport
    if (isSame) {
      return
    }
    viewport?.removeChangeListener(this)
    next?.addChangeListener(this)
    viewport = next
  }

  override fun stateChanged(event: ChangeEvent) = layer.arrange()
}
