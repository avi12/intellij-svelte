package com.avi12.intellijsvelte.audio

import kotlin.math.sqrt

internal const val BYTES_PER_SAMPLE = 2
private const val PCM16_FULL_SCALE = 32768.0
private const val MILLISECONDS_PER_SECOND = 1000
private const val BYTE_MASK = 0xFF
private const val BITS_PER_BYTE = 8
private const val MAX_DECIMATION = 6

/** The size in bytes of one frame: one 16-bit sample of every channel. */
internal fun frameBytes(channels: Int): Int = channels * BYTES_PER_SAMPLE

/** The bytes a line may hold queued: half a second, a whole number of frames. */
internal fun lineBufferBytes(
  sampleRate: Int,
  channels: Int
): Int = frameBytes(channels) * (sampleRate / 2)

/** The bytes of mono 16-bit audio that last `milliseconds`, a whole number of samples. */
internal fun chunkBytes(
  sampleRate: Int,
  milliseconds: Int
): Int = BYTES_PER_SAMPLE * (sampleRate * milliseconds / MILLISECONDS_PER_SECOND)

private fun sampleAt(
  pcm: ByteArray,
  index: Int
): Int {
  val low = pcm[index * BYTES_PER_SAMPLE].toInt() and BYTE_MASK
  val high = pcm[index * BYTES_PER_SAMPLE + 1].toInt()
  return (high shl BITS_PER_BYTE) or low
}

/** The root mean square of the first `length` bytes of 16-bit little-endian samples: 0 (silence) to 1 (full scale). */
internal fun rmsLevel(
  pcm: ByteArray,
  length: Int = pcm.size
): Double {
  val count = minOf(length, pcm.size) / BYTES_PER_SAMPLE
  val isSilent = count == 0
  if (isSilent) {
    return 0.0
  }
  val sumOfSquares = (0 until count).sumOf { index -> sampleAt(pcm, index).toDouble().let { it * it } }
  return minOf(1.0, sqrt(sumOfSquares / count) / PCM16_FULL_SCALE)
}

/** Mono samples averaged in windows of `factor`: audio captured at a multiple of the rate that was asked for. */
internal fun decimate(
  pcm: ByteArray,
  length: Int,
  factor: Int
): ByteArray {
  val isAtRate = factor <= 1
  if (isAtRate) {
    return pcm.copyOf(length)
  }
  val outCount = length / BYTES_PER_SAMPLE / factor
  val out = ByteArray(outCount * BYTES_PER_SAMPLE)
  for (outIndex in 0 until outCount) {
    val sum = (0 until factor).sumOf { sampleAt(pcm, outIndex * factor + it) }
    val sample = sum / factor
    out[outIndex * BYTES_PER_SAMPLE] = sample.toByte()
    out[outIndex * BYTES_PER_SAMPLE + 1] = (sample shr BITS_PER_BYTE).toByte()
  }
  return out
}

/** A capture rate the device has, and by how much it must be divided to give the rate that was asked for. */
internal data class CaptureRate(
  val sampleRate: Int,
  val factor: Int
)

/** The asked-for rate if the device captures it, else the nearest whole multiple of it that it does. */
internal fun captureRateFor(
  requested: Int,
  isSupported: (Int) -> Boolean
): CaptureRate? =
  (1..MAX_DECIMATION)
    .map { CaptureRate(requested * it, it) }
    .firstOrNull { isSupported(it.sampleRate) }

/** Whole frames ready to play and the bytes of a frame that is not complete yet. */
internal class FrameSplit(
  val whole: ByteArray,
  val rest: ByteArray
)

/** Joins what was left of the last write to a new one and cuts at a frame boundary, so a line is never given half a frame. */
internal fun splitFrames(
  carry: ByteArray,
  data: ByteArray,
  frameBytes: Int
): FrameSplit {
  val joined = carry + data
  val wholeBytes = joined.size - joined.size % frameBytes
  return FrameSplit(joined.copyOf(wholeBytes), joined.copyOfRange(wholeBytes, joined.size))
}

/** Where the device with this id is among the listed ones, or null when there is none. */
internal fun findDevice(
  ids: List<String>,
  wanted: String
): Int? = ids.indexOf(wanted).takeIf { it >= 0 }
