package com.avi12.intellijsvelte.ui.widgets.canvas

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.EDT
import com.intellij.openapi.components.service
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.nio.file.Path

private const val COMMANDS = "commands"
private const val FONT = "font"
private const val LEFT = "x"
private const val TOP = "y"
private const val FAMILIES = "families"
private const val IS_BOLD = "isBold"
private const val IS_ITALIC = "isItalic"
private const val SIZE = "size"

/** What the app asks of one canvas, named by its element's id. */
internal fun canvasHandlers(context: IdeContext): Map<String, IdeHandler> {
  suspend fun <Result> onCanvas(
    data: JsonValue,
    work: (CanvasSurface) -> Result
  ): Result {
    val id = data.requireInt(Field.ID)
    val host = context.project.service<HostService>()
    return withContext(Dispatchers.EDT) {
      val surface = host.ui.component(id) as? CanvasSurface ?: error("The component $id is no canvas")
      work(surface)
    }
  }
  return mapOf(
    MessageType.DRAW_CANVAS to { data ->
      val id = data.requireInt(Field.ID)
      val host = context.project.service<HostService>()
      withContext(Dispatchers.EDT) { host.ui.deliver(id, data.member(COMMANDS)) }
      JsonNull
    },
    MessageType.COPY_CANVAS to { data ->
      val source = data.requireInt(Field.SOURCE)
      val image = data.requireInt(Field.IMAGE)
      val host = context.project.service<HostService>()
      onCanvas(data) { target ->
        val copied = host.ui.component(source) as? CanvasSurface ?: error("The component $source is no canvas")
        target.keepCopy(copied, image)
      }
      JsonNull
    },
    MessageType.PRESENT_CANVAS_FRAME to { data ->
      val location = frameLocation(data)
      val frames = onCanvas(data) { it.frames }
      // The file is read off the UI thread; the answer tells the plugin it may write the next frame
      val picture = blocking { frames.read(location) }
      onCanvas(data) { it.show(picture) }
      JsonNull
    },
    MessageType.MEASURE_CANVAS_TEXT to { data -> measure(data) },
    MessageType.READ_CANVAS_PIXELS to { data ->
      val surface = onCanvas(data) { it }
      val left = data.requireInt(LEFT)
      val top = data.requireInt(TOP)
      val width = data.requireInt(Field.WIDTH)
      val height = data.requireInt(Field.HEIGHT)
      // After everything drawn so far, which waits on the same thread
      val pixels =
        withContext(CanvasQueue.dispatcher) {
          pixelsOfImage(surface.raster.pixels(left, top, width, height))
        }
      jsonObject(Field.DATA to pixels.toJson())
    }
  )
}

private fun frameLocation(data: JsonValue) =
  FrameLocation(
    file = Path.of(data.requireString(Field.PATH)),
    width = data.requireInt(Field.WIDTH),
    height = data.requireInt(Field.HEIGHT),
    half = data.requireInt(Field.HALF),
    isOpaque = data.member(Field.IS_OPAQUE).booleanOrNull() == true
  )

/** The metrics of a text in the font the plugin read from its `font` shorthand. */
private fun measure(data: JsonValue): JsonObject {
  val parts = data.member(FONT)
  val font =
    fontOf(
      parts.requireString(FAMILIES),
      parts.member(IS_BOLD).booleanOrNull() == true,
      parts.member(IS_ITALIC).booleanOrNull() == true,
      requireNotNull(parts.member(SIZE).doubleOrNull()) { "A font has a size" }.toFloat()
    )
  val metrics = measureText(data.requireString(Field.TEXT), font)
  return JsonObject(LinkedHashMap(metrics.mapValues { JsonNumber(it.value.toDouble()) }))
}
