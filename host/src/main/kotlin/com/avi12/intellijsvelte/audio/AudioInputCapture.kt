package com.avi12.intellijsvelte.audio

import java.util.concurrent.atomic.AtomicBoolean
import javax.sound.sampled.AudioFormat
import javax.sound.sampled.AudioSystem
import javax.sound.sampled.DataLine
import javax.sound.sampled.TargetDataLine
import kotlin.concurrent.thread

private const val SAMPLE_BITS = 16
private const val CHUNK_MILLISECONDS = 50

/** A microphone that is a name and a way to open it; the name is the id the app picks it by. */
internal class MicrophoneDevice(
  val id: String,
  private val mixerInfo: javax.sound.sampled.Mixer.Info
) {
  fun open(format: AudioFormat): TargetDataLine = AudioSystem.getTargetDataLine(format, mixerInfo)

  fun supports(format: AudioFormat): Boolean =
    AudioSystem.getMixer(mixerInfo).isLineSupported(DataLine.Info(TargetDataLine::class.java, format))
}

private fun monoFormat(sampleRate: Int) = AudioFormat(sampleRate.toFloat(), SAMPLE_BITS, 1, true, false)

/** Every device that can capture, named as the system names it; two with one name collapse into the first. */
internal fun microphoneDevices(): List<MicrophoneDevice> =
  AudioSystem
    .getMixerInfo()
    .filter { AudioSystem.getMixer(it).targetLineInfo.any { info -> info.lineClass == TargetDataLine::class.java } }
    .map { MicrophoneDevice(it.name, it) }
    .distinctBy { it.id }

/**
 * One microphone: mono 16-bit PCM at the rate asked for, in chunks of about 50 ms from a daemon thread. A device that
 * only captures at a multiple of that rate is averaged down. A failure after opening is reported once, then it stops.
 */
internal class AudioInputCapture private constructor(
  private val line: TargetDataLine,
  private val factor: Int,
  private val onChunk: (pcm: ByteArray, level: Double) -> Unit,
  private val onFailure: (AudioFailure) -> Unit
) {
  private val isClosed = AtomicBoolean()

  fun start(captureRate: Int) {
    line.start()
    val buffer = ByteArray(chunkBytes(captureRate, CHUNK_MILLISECONDS))
    thread(isDaemon = true, name = "intellij-svelte-audio-input") { capture(buffer) }
  }

  fun close() {
    if (isClosed.compareAndSet(false, true)) {
      line.stop()
      line.close()
    }
  }

  private fun capture(buffer: ByteArray) {
    val failure =
      runCatching {
        while (!isClosed.get()) {
          val count = line.read(buffer, 0, buffer.size)
          check(count > 0 || isClosed.get()) { "the microphone stopped" }
          val hasRead = count > 0
          if (hasRead) {
            val pcm = decimate(buffer, count, factor)
            onChunk(pcm, rmsLevel(pcm))
          }
        }
      }.exceptionOrNull()
    val isUnexpectedFailure = failure != null && !isClosed.get()
    if (isUnexpectedFailure) {
      close()
      onFailure(microphoneFailure(failure))
    }
  }

  companion object {
    /** Opens a microphone (the default one when `device` is null); it throws what Java Sound throws when it cannot. */
    fun open(
      device: MicrophoneDevice?,
      sampleRate: Int,
      onChunk: (pcm: ByteArray, level: Double) -> Unit,
      onFailure: (AudioFailure) -> Unit
    ): AudioInputCapture {
      val rate =
        captureRateFor(sampleRate) { rate ->
          device?.supports(monoFormat(rate)) ?: AudioSystem.isLineSupported(lineInfo(rate))
        }
          ?: throw IllegalArgumentException("no microphone captures at $sampleRate Hz")
      val format = monoFormat(rate.sampleRate)
      val line = device?.open(format) ?: AudioSystem.getTargetDataLine(format)
      line.open(format)
      return AudioInputCapture(line, rate.factor, onChunk, onFailure).also { it.start(rate.sampleRate) }
    }

    private fun lineInfo(sampleRate: Int) = DataLine.Info(TargetDataLine::class.java, monoFormat(sampleRate))
  }
}
