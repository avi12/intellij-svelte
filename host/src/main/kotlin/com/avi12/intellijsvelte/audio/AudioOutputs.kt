package com.avi12.intellijsvelte.audio

import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonShapeException
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import java.util.Base64
import java.util.concurrent.ConcurrentHashMap

/** The speaker lines the app opened, by the number it gave each; they play on their own threads. */
internal class AudioOutputs {
  private val lines = ConcurrentHashMap<Int, AudioOutputLine>()

  fun handlers(): Map<String, IdeHandler> =
    mapOf(
      MessageType.OPEN_AUDIO_OUTPUT to { data -> open(data) },
      MessageType.WRITE_AUDIO_OUTPUT to { data -> write(data) },
      MessageType.CONTROL_AUDIO_OUTPUT to { data -> control(data) },
      MessageType.AUDIO_OUTPUT_STATUS to { data -> status(data) }
    )

  fun close(audioId: Int) {
    lines.remove(audioId)?.close()
  }

  fun closeAll() {
    lines.values.forEach(AudioOutputLine::close)
    lines.clear()
  }

  private suspend fun open(data: JsonValue): JsonValue {
    val audioId = data.requireInt(Field.AUDIO_ID)
    val sampleRate = data.requireInt(Field.SAMPLE_RATE)
    val channels = data.requireInt(Field.CHANNELS)
    val deviceName = data.member(Field.DEVICE_ID).stringOrNull()
    val line =
      blocking {
        runCatching { AudioOutputLine.open(sampleRate, channels, deviceName) }
      }.getOrElse { error(NO_OUTPUT_MESSAGE) }
    lines.put(audioId, line)?.close()
    return JsonNull
  }

  private fun write(data: JsonValue): JsonValue {
    val pcm = Base64.getDecoder().decode(data.requireString(Field.PCM))
    lines[data.requireInt(Field.AUDIO_ID)]?.write(pcm)
    return JsonNull
  }

  private fun control(data: JsonValue): JsonValue {
    val wire = data.requireString(Field.COMMAND)
    val command =
      OutputCommand.entries.firstOrNull { it.wire == wire } ?: throw JsonShapeException("unknown command '$wire'")
    val line = lines[data.requireInt(Field.AUDIO_ID)] ?: return JsonNull
    when (command) {
      OutputCommand.FLUSH -> line.flush()
      OutputCommand.PAUSE -> line.pause()
      OutputCommand.RESUME -> line.resume()
    }
    return JsonNull
  }

  private fun status(data: JsonValue): JsonValue {
    val audioId = data.requireInt(Field.AUDIO_ID)
    val line = lines[audioId] ?: error("The audio line $audioId is not open")
    val status = line.status()
    return jsonObject(
      Field.PLAYED_FRAMES to JsonNumber(status.playedFrames.toDouble()),
      Field.WRITTEN_FRAMES to JsonNumber(status.writtenFrames.toDouble())
    )
  }
}
