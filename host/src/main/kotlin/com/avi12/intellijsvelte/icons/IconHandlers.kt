package com.avi12.intellijsvelte.icons

import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.images.ImageSource
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType

/** Icons the app names and pictures it wants decoded; both answer null for what the host cannot read. */
internal fun iconHandlers(): Map<String, IdeHandler> =
  mapOf(
    MessageType.READ_ICON to { data -> blocking { readIcon(data) } },
    MessageType.READ_IMAGE to { data -> blocking { readImage(data) } }
  )

private fun readIcon(data: JsonValue): JsonValue {
  val name = data.member(Field.NAME).stringOrNull()
  val path = data.member(Field.PATH).stringOrNull()
  val icon = name?.let(IconSources::named) ?: path?.let(IconSources::file) ?: return JsonNull
  return jsonObject(Field.PNG to IconImages.render(icon, data.requireInt(Field.SIZE)).toJson())
}

private fun readImage(data: JsonValue): JsonValue {
  val source = ImageSource.of(data.member(Field.SOURCE).withDataAsPng()) ?: return JsonNull
  val fitted = IconImages.fit(source, data.requireInt(Field.WIDTH), data.requireInt(Field.HEIGHT)) ?: return JsonNull
  return jsonObject(
    Field.IMAGE to fitted.image.toJson(),
    Field.WIDTH to JsonNumber(fitted.width.toDouble()),
    Field.HEIGHT to JsonNumber(fitted.height.toDouble())
  )
}

/** A picture's bytes arrive as `{ data }`; the drawing code reads them as the PNG source it decodes any raster from. */
private fun JsonValue.withDataAsPng(): JsonValue =
  member(Field.DATA).stringOrNull()?.let { jsonObject(Field.PNG to it.toJson()) } ?: this

private fun ImageSource.toJson(): JsonValue =
  when (this) {
    is ImageSource.Svg -> jsonObject(Field.SVG to source.toJson())
    is ImageSource.Png -> jsonObject(Field.PNG to base64.toJson())
    is ImageSource.Text -> jsonObject(Field.TEXT to text.toJson(), Field.FONT_FAMILY to typeset.fontFamily.toJson())
  }
