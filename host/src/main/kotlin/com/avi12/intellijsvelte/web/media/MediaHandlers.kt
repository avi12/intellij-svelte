package com.avi12.intellijsvelte.web.media

import com.avi12.intellijsvelte.audio.microphoneDevices
import com.avi12.intellijsvelte.audio.speakerDevices
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.MediaMessage
import com.avi12.intellijsvelte.wire.web.runtime.MediaField
import com.avi12.intellijsvelte.wire.web.runtime.MediaKind
import com.intellij.openapi.application.EDT
import com.intellij.openapi.ui.Messages
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.Base64

/** A line of the chooser. */
private class Choice(
  val id: String,
  val label: String,
  val surface: Surface? = null,
  val width: Int = 0,
  val height: Int = 0
) {
  fun toJson(): JsonValue =
    jsonObject(
      Field.ID to id.toJson(),
      Field.LABEL to label.toJson(),
      Field.SURFACE to (surface?.wire?.toJson() ?: JsonNull),
      Field.WIDTH to JsonNumber(width.toDouble()),
      Field.HEIGHT to JsonNumber(height.toDouble())
    )
}

/** The messages of navigator.mediaDevices. Nothing is held between them, so there is nothing to release. */
internal fun IdeContext.mediaHandlers(): Map<String, IdeHandler> =
  mapOf(
    MediaMessage.LIST_MEDIA_DEVICES to { _ -> listDevices() },
    MediaMessage.CHOOSE_MEDIA_SOURCE to { data ->
      choose(data.requireString(Field.KIND), data.requireString(Field.TITLE))
    },
    MediaMessage.CAPTURE_DISPLAY to { data -> capture(data.requireString(MediaField.SOURCE_ID)) }
  )

private suspend fun listDevices(): JsonValue =
  blocking {
    val inputs = microphoneDevices().map { it.id to MediaKind.AUDIO_INPUT }
    val outputs = speakerDevices().map { it.name to MediaKind.AUDIO_OUTPUT }
    JsonArray(
      (inputs + outputs).map { (name, kind) ->
        jsonObject(Field.ID to name.toJson(), Field.LABEL to name.toJson(), Field.KIND to kind.toJson())
      }
    )
  }

private suspend fun IdeContext.choose(
  kind: String,
  title: String
): JsonValue {
  val isDisplay = kind == MediaKind.DISPLAY
  val choices =
    if (isDisplay) {
      withContext(Dispatchers.EDT) {
        displaySources().map { Choice(it.id, it.label, it.surface, it.bounds.width, it.bounds.height) }
      }
    } else {
      blocking { speakerDevices().map { Choice(it.name, it.name) } }
    }
  if (choices.isEmpty()) {
    return JsonNull
  }
  val labels = choices.mapIndexed { index, choice -> "${index + 1}. ${choice.label}" }.toTypedArray()
  val picked =
    withContext(Dispatchers.EDT) {
      Messages.showEditableChooseDialog(title, title, Messages.getQuestionIcon(), labels, labels.first(), null)
    }
  return choices.getOrNull(labels.indexOf(picked))?.toJson() ?: JsonNull
}

private suspend fun capture(sourceId: String): JsonValue {
  val source = withContext(Dispatchers.EDT) { displaySources().firstOrNull { it.id == sourceId } } ?: return JsonNull
  val window = source.window
  val isScreen = window == null
  val image =
    if (isScreen) {
      blocking { captureScreen(source.bounds) }
    } else {
      withContext(Dispatchers.EDT) { paintWindow(requireNotNull(window)) }
    }
  val png = blocking { Base64.getEncoder().encodeToString(encodePng(image)) }
  return jsonObject(Field.PNG to png.toJson())
}
