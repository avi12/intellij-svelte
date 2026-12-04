package com.avi12.intellijsvelte.audio

import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong
import javax.sound.sampled.AudioFormat
import javax.sound.sampled.AudioSystem
import javax.sound.sampled.SourceDataLine
import kotlin.concurrent.thread

private const val SAMPLE_BITS = 16
private const val POLL_MILLISECONDS = 100L

/** What a speaker line has played and been given, counted since its last flush. */
internal data class OutputStatus(
  val playedFrames: Long,
  val writtenFrames: Long
)

/**
 * One speaker line. `write` only queues; a daemon thread feeds the line, so the caller never waits for the speakers.
 * The frames played are the line's own count, which flush and pause leave alone, less where the last flush stood.
 */
internal class AudioOutputLine private constructor(
  private val line: SourceDataLine,
  private val frameBytes: Int
) {
  private val queue = LinkedBlockingQueue<ByteArray>()
  private val writtenFrames = AtomicLong()
  private val flushedAtFrame = AtomicLong()
  private val isClosed = AtomicBoolean()
  private var carry = ByteArray(0)

  init {
    thread(isDaemon = true, name = "intellij-svelte-audio-output") { feedLine() }
  }

  @Synchronized
  fun write(pcm: ByteArray) {
    val split = splitFrames(carry, pcm, frameBytes)
    carry = split.rest
    if (split.whole.isEmpty()) {
      return
    }
    writtenFrames.addAndGet((split.whole.size / frameBytes).toLong())
    queue.put(split.whole)
  }

  @Synchronized
  fun flush() {
    queue.clear()
    carry = ByteArray(0)
    line.flush()
    flushedAtFrame.set(line.longFramePosition)
    writtenFrames.set(0)
  }

  fun pause() = line.stop()

  fun resume() = line.start()

  fun status(): OutputStatus {
    val played = (line.longFramePosition - flushedAtFrame.get()).coerceAtLeast(0)
    return OutputStatus(played, writtenFrames.get().coerceAtLeast(played))
  }

  fun close() {
    if (!isClosed.compareAndSet(false, true)) {
      return
    }
    queue.clear()
    line.stop()
    line.flush()
    line.close()
  }

  private fun feedLine() {
    while (!isClosed.get()) {
      val chunk = queue.poll(POLL_MILLISECONDS, TimeUnit.MILLISECONDS) ?: continue
      line.write(chunk, 0, chunk.size)
    }
  }

  companion object {
    /** Opens the named speakers, or the default ones, for 16-bit little-endian PCM; it throws what Java Sound throws when it cannot. */
    fun open(
      sampleRate: Int,
      channels: Int,
      deviceName: String?
    ): AudioOutputLine {
      val format = AudioFormat(sampleRate.toFloat(), SAMPLE_BITS, channels, true, false)
      val isDefaultDevice = deviceName == null
      val line =
        if (isDefaultDevice) {
          AudioSystem.getSourceDataLine(format)
        } else {
          AudioSystem.getSourceDataLine(format, speakerDevices().first { it.name == deviceName })
        }
      line.open(format, lineBufferBytes(sampleRate, channels))
      line.start()
      return AudioOutputLine(line, frameBytes(channels))
    }
  }
}
