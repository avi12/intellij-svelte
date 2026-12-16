package com.avi12.intellijsvelte.audio

import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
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

/** Sound queued for the line, and the flush it was queued after: a chunk from before the last flush is dropped. */
private class QueuedChunk(
  val generation: Int,
  val pcm: ByteArray
)

/**
 * One speaker line. `write` only queues; a daemon thread feeds the line, so the caller never waits for the speakers.
 * The frames played are the line's own count, which flush and pause leave alone, less where the last flush stood.
 * A flush also stops the feeding thread's chunk in flight, so no sound from before it is heard after it.
 */
internal class AudioOutputLine private constructor(
  private val line: SourceDataLine,
  private val frameBytes: Int
) {
  private val queue = LinkedBlockingQueue<QueuedChunk>()
  private val generation = AtomicInteger()
  private val isPaused = AtomicBoolean()

  // Started again only once new sound is in it: a line started empty replays what its buffer last held
  private val isStartPending = AtomicBoolean()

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
    queue.put(QueuedChunk(generation.get(), split.whole))
  }

  @Synchronized
  fun flush() {
    generation.incrementAndGet()
    queue.clear()
    carry = ByteArray(0)
    // A running line keeps what it holds and lets a blocked write finish: stopped, the flush drops both
    line.stop()
    line.flush()
    isStartPending.set(!isPaused.get())
    flushedAtFrame.set(line.longFramePosition)
    writtenFrames.set(0)
  }

  fun pause() {
    isPaused.set(true)
    isStartPending.set(false)
    line.stop()
  }

  fun resume() {
    isPaused.set(false)
    val isEmpty = line.available() >= line.bufferSize
    if (isEmpty) {
      isStartPending.set(true)
      return
    }
    line.start()
  }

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
      writeUnlessFlushed(chunk)
    }
  }

  private fun writeUnlessFlushed(chunk: QueuedChunk) {
    var offset = 0

    fun shouldWrite(): Boolean {
      val isLeft = offset < chunk.pcm.size
      val isCurrent = chunk.generation == generation.get()
      return isLeft && isCurrent && !isClosed.get()
    }
    while (shouldWrite()) {
      offset += line.write(chunk.pcm, offset, writableBytes(chunk.pcm.size - offset))
      // A flush during the write has dropped what it wrote: starting then would play the stale buffer
      val isStillCurrent = chunk.generation == generation.get()
      if (isStillCurrent) {
        startIfPending()
      }
    }
  }

  // A stopped line takes only what fits, so a write before the start never blocks
  private fun writableBytes(remaining: Int): Int {
    if (!isStartPending.get()) {
      return remaining
    }
    val fits = line.available() / frameBytes * frameBytes
    return minOf(remaining, fits)
  }

  private fun startIfPending() {
    val isStarting = isStartPending.compareAndSet(true, false) && !isPaused.get()
    if (isStarting) {
      line.start()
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
