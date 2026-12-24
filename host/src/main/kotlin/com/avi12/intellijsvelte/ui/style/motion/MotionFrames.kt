package com.avi12.intellijsvelte.ui.style.motion

import javax.swing.SwingUtilities
import javax.swing.Timer
import kotlin.math.ceil

private const val FRAME_MILLIS = 15.0
private const val NANOS_PER_MILLI = 1_000_000.0

/** What shows a new picture in time. */
internal fun interface FrameRider {
  /** Shows the picture of [now], in milliseconds, and gives how long it stays as it is: null when it is the last. */
  fun frame(now: Double): Double?
}

/**
 * The one timer behind everything that moves. It runs only while something does, and sleeps through a delay that
 * everything waits out. All that starts in one event of the UI thread starts at one moment, and moves together.
 */
internal object MotionFrames {
  private val wakes = LinkedHashMap<FrameRider, Double>()
  private var timer: Timer? = null
  private var moment: Double? = null

  val isIdle: Boolean
    get() = wakes.isEmpty()

  /** The time of this event of the UI thread. */
  fun now(): Double =
    moment ?: (System.nanoTime() / NANOS_PER_MILLI).also {
      moment = it
      SwingUtilities.invokeLater { moment = null }
    }

  /** Asks for a frame of [rider] once [rest] milliseconds are over. */
  fun ride(
    rider: FrameRider,
    rest: Double,
  ) {
    wakes[rider] = now() + rest
    schedule(FRAME_MILLIS)
  }

  fun leave(rider: FrameRider) {
    wakes.remove(rider)
    if (isIdle) {
      timer?.stop()
      timer = null
    }
  }

  private fun tick() {
    moment = null
    val now = now()
    for ((rider, wake) in wakes.toMap()) {
      val isDue = wake <= now
      if (!isDue) {
        continue
      }
      val rest = rider.frame(now)
      val isLast = rest == null
      if (isLast) {
        wakes.remove(rider)
      } else {
        wakes[rider] = now + rest
      }
    }
    timer = null
    val spent = System.nanoTime() / NANOS_PER_MILLI - now
    schedule(FRAME_MILLIS - spent)
  }

  private fun schedule(least: Double) {
    val next = wakes.values.minOrNull() ?: return
    timer?.stop()
    val delay = maxOf(least, next - now(), 1.0)
    timer =
      Timer(ceil(delay).coerceAtMost(Int.MAX_VALUE.toDouble()).toInt()) { tick() }.apply {
        isRepeats = false
        start()
      }
  }
}
