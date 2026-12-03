package com.avi12.intellijsvelte.audio

import com.avi12.intellijsvelte.ide.HostSender
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import java.util.Base64
import java.util.concurrent.ConcurrentHashMap

private fun failureJson(failure: AudioFailure): JsonValue =
  jsonObject(Field.REASON to failure.reason.wire.toJson(), Field.MESSAGE to (failure.message ?: "").toJson())

/** The microphones the app opened, by the number it gave each; their audio is pushed to the app from capture threads. */
internal class AudioInputs(
  private val send: HostSender
) {
  private val captures = ConcurrentHashMap<Int, AudioInputCapture>()

  val handlers: Map<String, IdeHandler> =
    mapOf(
      MessageType.LIST_AUDIO_INPUTS to { list() },
      MessageType.OPEN_AUDIO_INPUT to { data -> open(data) }
    )

  fun close(audioId: Int) {
    captures.remove(audioId)?.close()
  }

  fun closeAll() {
    captures.values.forEach(AudioInputCapture::close)
    captures.clear()
  }

  private suspend fun list(): JsonValue =
    blocking {
      JsonArray(
        microphoneDevices().map { jsonObject(Field.ID to it.id.toJson(), Field.NAME to it.id.toJson()) }
      )
    }

  private suspend fun open(data: JsonValue): JsonValue {
    val audioId = data.requireInt(Field.AUDIO_ID)
    val sampleRate = data.requireInt(Field.SAMPLE_RATE)
    val deviceId = data.member(Field.DEVICE_ID).stringOrNull()
    val opened =
      blocking {
        runCatching {
          AudioInputCapture.open(
            device = deviceId?.let(::deviceNamed),
            sampleRate = sampleRate,
            onChunk = { pcm, level -> report(audioId, pcm, level, null) },
            onFailure = { failure ->
              captures.remove(audioId)
              report(audioId, ByteArray(0), 0.0, failure)
            }
          )
        }
      }
    val capture =
      opened.getOrElse {
        return jsonObject(
          Field.FAILURE to
            failureJson(
              when (it) {
                is AudioFailure -> it
                else -> microphoneFailure(it)
              }
            )
        )
      }
    captures.put(audioId, capture)?.close()
    return jsonObject(Field.FAILURE to JsonNull)
  }

  private fun deviceNamed(id: String): MicrophoneDevice {
    val devices = microphoneDevices()
    val index =
      findDevice(devices.map { it.id }, id)
        ?: throw AudioFailure(AudioFailureReason.MISSING, "No microphone is named '$id'.")
    return devices[index]
  }

  private fun report(
    audioId: Int,
    pcm: ByteArray,
    level: Double,
    failure: AudioFailure?
  ) {
    val event =
      jsonObject(
        Field.AUDIO_ID to audioId.toJson(),
        Field.PCM to Base64.getEncoder().encodeToString(pcm).toJson(),
        Field.LEVEL to JsonNumber(level),
        Field.ERROR to (failure?.let(::failureJson) ?: JsonNull)
      )
    send(MessageType.AUDIO_INPUT_EVENT, event)
  }
}
