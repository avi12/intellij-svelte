package com.avi12.intellijsvelte.audio

import org.junit.jupiter.api.Assertions.assertArrayEquals
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.nio.ByteBuffer
import java.nio.ByteOrder
import javax.sound.sampled.LineUnavailableException

private fun pcmOf(vararg samples: Int): ByteArray {
  val buffer = ByteBuffer.allocate(samples.size * 2).order(ByteOrder.LITTLE_ENDIAN)
  samples.forEach { buffer.putShort(it.toShort()) }
  return buffer.array()
}

class PcmMathTest {
  @Test
  fun `silence has level 0 and a full-scale square wave has level 1`() {
    assertEquals(0.0, rmsLevel(pcmOf(0, 0, 0, 0)))
    assertEquals(1.0, rmsLevel(pcmOf(-32768, -32768, -32768)), 0.0001)
    assertEquals(0.0, rmsLevel(ByteArray(0)))
  }

  @Test
  fun `the level of half scale is a half`() {
    assertEquals(0.5, rmsLevel(pcmOf(16384, -16384, 16384, -16384)), 0.0001)
  }

  @Test
  fun `only the length asked for is measured`() {
    assertEquals(0.0, rmsLevel(pcmOf(0, 0, 30000, 30000), 4))
  }

  @Test
  fun `frames and chunks are counted in whole samples`() {
    assertEquals(4, frameBytes(2))
    assertEquals(1600, chunkBytes(16_000, 50))
    assertEquals(2 * 2 * 12_000, lineBufferBytes(24_000, 2))
  }

  @Test
  fun `decimating averages each window`() {
    val out = decimate(pcmOf(10, 20, 30, 50, 100), 10, 2)
    assertArrayEquals(pcmOf(15, 40), out)
  }

  @Test
  fun `a factor of one copies only the bytes read`() {
    assertArrayEquals(pcmOf(1, 2), decimate(pcmOf(1, 2, 3), 4, 1))
  }

  @Test
  fun `the capture rate is the asked one, else the nearest multiple the device has`() {
    assertEquals(CaptureRate(16_000, 1), captureRateFor(16_000) { true })
    assertEquals(CaptureRate(48_000, 3), captureRateFor(16_000) { it == 48_000 })
    assertNull(captureRateFor(16_000) { false })
  }

  @Test
  fun `a write is cut at a frame and the rest waits for the next`() {
    val first = splitFrames(ByteArray(0), byteArrayOf(1, 2, 3, 4, 5), 4)
    assertArrayEquals(byteArrayOf(1, 2, 3, 4), first.whole)
    assertArrayEquals(byteArrayOf(5), first.rest)
    val second = splitFrames(first.rest, byteArrayOf(6, 7, 8), 4)
    assertArrayEquals(byteArrayOf(5, 6, 7, 8), second.whole)
    assertEquals(0, second.rest.size)
  }

  @Test
  fun `a device is found by its id`() {
    assertEquals(1, findDevice(listOf("A", "B"), "B"))
    assertNull(findDevice(listOf("A", "B"), "C"))
  }

  @Test
  fun `failures are sorted by what Java Sound threw`() {
    assertEquals(AudioFailureReason.DENIED, classifyFailure(SecurityException()))
    assertEquals(AudioFailureReason.BUSY, classifyFailure(LineUnavailableException()))
    assertEquals(AudioFailureReason.MISSING, classifyFailure(IllegalArgumentException()))
    assertEquals(AudioFailureReason.FAILED, classifyFailure(IllegalStateException()))
  }

  @Test
  fun `a failed microphone says what to do`() {
    assertTrue(microphoneFailure(SecurityException()).message.orEmpty().contains("privacy settings"))
    assertTrue(microphoneFailure(RuntimeException("boom")).message.orEmpty().contains("boom"))
  }
}
