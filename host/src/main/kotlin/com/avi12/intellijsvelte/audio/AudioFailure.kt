package com.avi12.intellijsvelte.audio

import javax.sound.sampled.LineUnavailableException

/** Why a line could not be opened or stopped; `wire` is how the app spells it. */
internal enum class AudioFailureReason(
  val wire: String
) {
  DENIED("denied"),
  MISSING("missing"),
  BUSY("busy"),
  FAILED("failed")
}

/** A failure the app is told about, with the words for the person who has to fix it. */
internal class AudioFailure(
  val reason: AudioFailureReason,
  message: String
) : IllegalStateException(message)

internal const val NO_OUTPUT_MESSAGE =
  "No audio output device can play this sound. Connect speakers or headphones, or enable one in the system's sound settings."

/** Sorts what Java Sound throws: the system refusing, the line being taken, no line fitting the request, or anything else. */
internal fun classifyFailure(error: Throwable): AudioFailureReason =
  when (error) {
    is SecurityException -> AudioFailureReason.DENIED
    is LineUnavailableException -> AudioFailureReason.BUSY
    is IllegalArgumentException -> AudioFailureReason.MISSING
    else -> AudioFailureReason.FAILED
  }

/** The failure for something that went wrong with a microphone, in words that name the fix. */
internal fun microphoneFailure(error: Throwable): AudioFailure {
  val reason = classifyFailure(error)
  val message =
    when (reason) {
      AudioFailureReason.DENIED -> {
        "The system does not let this IDE use the microphone. Allow microphone access for the IDE in the system's privacy settings."
      }

      AudioFailureReason.MISSING -> {
        "No microphone was found. Connect one, or choose another device."
      }

      AudioFailureReason.BUSY -> {
        "The microphone is in use by another program. Close that program and try again."
      }

      AudioFailureReason.FAILED -> {
        "The microphone could not be used: ${error.message ?: error.javaClass.simpleName}"
      }
    }
  return AudioFailure(reason, message)
}
