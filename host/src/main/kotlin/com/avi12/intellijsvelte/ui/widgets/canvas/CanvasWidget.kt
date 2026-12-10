package com.avi12.intellijsvelte.ui.widgets.canvas

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.widgets.canvas.surface.CanvasSurface
import com.intellij.ui.scale.JBUIScale

/** The native `<canvas>`: painted by Java2D, so it needs no browser. */
internal class CanvasWidget(
  private val context: WidgetContext
) : Widget() {
  override val component =
    CanvasSurface(
      deviceScale = {
        JBUIScale.scale(1f).toDouble() to (it.graphicsConfiguration?.defaultTransform?.scaleX ?: 1.0)
      },
      onLost = { context.emit(EventName.CONTEXT_RESTORED, JsonNull) }
    )

  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.WIDTH to { resize(width = it.intOrNull()) },
        Attribute.HEIGHT to { resize(height = it.intOrNull()) }
      )

  init {
    val pointer = CanvasPointer({ JBUIScale.scale(1f).toDouble() }, context.emit)
    component.addMouseListener(pointer)
    component.addMouseMotionListener(pointer)
    component.addMouseWheelListener(pointer)
  }

  /** A batch of drawing commands. */
  override fun receive(message: JsonValue) = component.draw(message.itemsOrEmpty())

  private fun resize(
    width: Int? = null,
    height: Int? = null
  ) {
    component.resizePicture(width ?: component.cssWidth, height ?: component.cssHeight)
    context.notifyParent()
  }
}
