package com.avi12.intellijsvelte.audio

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Assumptions.assumeTrue
import org.junit.jupiter.api.Test

/** Runs on a machine with a speaker only; on one without (a build server) it is skipped, never failed. */
class AudioLineSmokeTest {
  @Test
  fun `a silent clip is played and counted, and a flush starts the count again`() {
    val line = runCatching { AudioOutputLine.open(SAMPLE_RATE, 1, null) }.getOrNull()
    assumeTrue(line != null, "no audio output device on this machine")
    checkNotNull(line)
    try {
      line.write(ByteArray(SAMPLE_RATE / 5 * 2))
      assertEquals((SAMPLE_RATE / 5).toLong(), line.status().writtenFrames)
      Thread.sleep(SETTLE_MILLISECONDS)
      assertTrue(line.status().playedFrames > 0)
      line.flush()
      assertEquals(0L, line.status().writtenFrames)
    } finally {
      line.close()
    }
  }

  private companion object {
    const val SAMPLE_RATE = 8_000
    const val SETTLE_MILLISECONDS = 400L
  }
}
