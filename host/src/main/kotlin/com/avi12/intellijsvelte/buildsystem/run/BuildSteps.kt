package com.avi12.intellijsvelte.buildsystem.run

/** Where a step of a build is; [wire] is the app's word for it. */
internal enum class StepStatus(
  val wire: String
) {
  RUNNING("running"),
  SUCCESS("success"),
  FAILURE("failure"),
  SKIPPED("skipped");

  val isFinal: Boolean get() = this != RUNNING

  companion object {
    fun of(wire: String?): StepStatus = entries.firstOrNull { it.wire == wire } ?: RUNNING
  }
}

internal data class StepProgress(
  val done: Long,
  val total: Long
)

/** What the app says of one step of a build. */
internal data class StepReport(
  val stepId: String,
  val parentId: String?,
  val title: String,
  val status: StepStatus,
  val message: String?,
  val progress: StepProgress?
)

/** A problem the app found in a file; [severity] is the app's word, line and column count from zero. */
internal data class ProblemReport(
  val stepId: String?,
  val message: String,
  val path: String,
  val line: Int,
  val column: Int,
  val severity: String?,
  val detail: String?
)

/** What the Build tree is told of a step. */
internal sealed interface StepEvent {
  val report: StepReport

  data class Started(
    override val report: StepReport
  ) : StepEvent

  data class Progressed(
    override val report: StepReport,
    val progress: StepProgress
  ) : StepEvent

  data class Finished(
    override val report: StepReport
  ) : StepEvent
}

/**
 * Turns the app's reports into the events the tree needs: a step starts once, however its first report reads, and
 * ends once. A report of a step that already ended, or of progress with no figures, says nothing.
 */
internal class StepTracker {
  private val open = HashSet<String>()
  private val ended = HashSet<String>()

  @Synchronized
  fun next(report: StepReport): List<StepEvent> {
    val id = report.stepId
    if (id in ended) {
      return emptyList()
    }

    val events = ArrayList<StepEvent>(2)
    val isNew = open.add(id)
    if (isNew) {
      events += StepEvent.Started(report)
    }

    if (report.status.isFinal) {
      open.remove(id)
      ended.add(id)
      events += StepEvent.Finished(report)
      return events
    }

    report.progress.takeUnless { isNew }?.let { events += StepEvent.Progressed(report, it) }
    return events
  }
}
