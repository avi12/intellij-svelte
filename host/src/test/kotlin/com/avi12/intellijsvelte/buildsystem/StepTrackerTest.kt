package com.avi12.intellijsvelte.buildsystem

import com.avi12.intellijsvelte.buildsystem.run.StepEvent
import com.avi12.intellijsvelte.buildsystem.run.StepProgress
import com.avi12.intellijsvelte.buildsystem.run.StepReport
import com.avi12.intellijsvelte.buildsystem.run.StepStatus
import com.avi12.intellijsvelte.buildsystem.run.StepTracker
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class StepTrackerTest {
  private fun report(
    status: StepStatus,
    progress: StepProgress? = null
  ) = StepReport("1", null, "compile", status, null, progress)

  @Test
  fun `a step starts once, shows progress and ends once`() {
    val tracker = StepTracker()

    val first = tracker.next(report(StepStatus.RUNNING))
    val figures = tracker.next(report(StepStatus.RUNNING, StepProgress(1, 2)))
    val bare = tracker.next(report(StepStatus.RUNNING))
    val end = tracker.next(report(StepStatus.SUCCESS))
    val again = tracker.next(report(StepStatus.FAILURE))

    assertTrue(first.single() is StepEvent.Started)
    assertTrue(figures.single() is StepEvent.Progressed)
    assertTrue(bare.isEmpty())
    assertTrue(end.single() is StepEvent.Finished)
    assertTrue(again.isEmpty())
  }

  @Test
  fun `a step first heard of as ended starts and ends`() {
    val events = StepTracker().next(report(StepStatus.SKIPPED))

    assertEquals(listOf("Started", "Finished"), events.map { it::class.simpleName })
  }
}
