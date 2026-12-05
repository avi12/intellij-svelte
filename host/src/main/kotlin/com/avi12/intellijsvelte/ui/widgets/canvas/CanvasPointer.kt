package com.avi12.intellijsvelte.ui.widgets.canvas

import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.EventName
import java.awt.event.InputEvent
import java.awt.event.MouseAdapter
import java.awt.event.MouseEvent
import java.awt.event.MouseWheelEvent
import javax.swing.SwingUtilities

private const val WHEEL_NOTCH_PIXELS = 100.0
private const val SECONDARY_BIT = 2
private const val MIDDLE_BIT = 4

/** The web's pointer and wheel events of a canvas, with the places in CSS pixels. */
internal class CanvasPointer(
  private val scale: () -> Double,
  private val emit: (name: String, payload: JsonValue) -> Unit
) : MouseAdapter() {
  override fun mousePressed(event: MouseEvent) = send(EventName.POINTER_DOWN, event)

  override fun mouseReleased(event: MouseEvent) = send(EventName.POINTER_UP, event)

  override fun mouseMoved(event: MouseEvent) = send(EventName.POINTER_MOVE, event)

  override fun mouseDragged(event: MouseEvent) = send(EventName.POINTER_MOVE, event)

  override fun mouseEntered(event: MouseEvent) = send(EventName.POINTER_ENTER, event)

  override fun mouseExited(event: MouseEvent) = send(EventName.POINTER_LEAVE, event)

  override fun mouseWheelMoved(event: MouseWheelEvent) {
    val turned = event.preciseWheelRotation * WHEEL_NOTCH_PIXELS
    val delta = turned to 0.0
    val (alongX, alongY) = delta.takeIf { event.isShiftDown } ?: (0.0 to turned)
    emit(EventName.WHEEL, payload(event, "deltaX" to JsonNumber(alongX), "deltaY" to JsonNumber(alongY)))
  }

  private fun send(
    name: String,
    event: MouseEvent
  ) = emit(name, payload(event))

  private fun payload(
    event: MouseEvent,
    vararg more: Pair<String, JsonValue>
  ): JsonValue {
    val primary = 1.takeIf { SwingUtilities.isLeftMouseButton(event) }
    val held =
      listOf(
        InputEvent.BUTTON1_DOWN_MASK to 1,
        InputEvent.BUTTON3_DOWN_MASK to SECONDARY_BIT,
        InputEvent.BUTTON2_DOWN_MASK to MIDDLE_BIT
      ).filter { (mask, _) -> event.modifiersEx and mask != 0 }
        .sumOf { it.second }
    // The web numbers the buttons from 0 and says -1 for none, AWT from 1 and says 0
    val button = event.button - 1
    return jsonObject(
      "offsetX" to JsonNumber(event.x / scale()),
      "offsetY" to JsonNumber(event.y / scale()),
      "button" to (button.takeIf { primary == null } ?: 0).toJson(),
      "buttons" to held.toJson(),
      "altKey" to event.isAltDown.toJson(),
      "ctrlKey" to event.isControlDown.toJson(),
      "metaKey" to event.isMetaDown.toJson(),
      "shiftKey" to event.isShiftDown.toJson(),
      *more
    )
  }
}
