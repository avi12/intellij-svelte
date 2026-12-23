package com.avi12.intellijsvelte.indexes.presence

import com.intellij.openapi.Disposable
import com.intellij.openapi.application.readAction
import com.intellij.openapi.components.Service
import com.intellij.openapi.project.DumbService
import com.intellij.openapi.project.Project
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.StateFlow
import kotlin.time.Duration

/**
 * Whether the project has an index, and reading once it has. The IDE may still be building one, or build none for as long
 * as the project is open, so nothing here waits without the caller's limit.
 *
 * The platform's own `waitForSmartMode` and `smartReadAction` leave a callback behind when their caller gives up, which in
 * a project that never gets an index stays until it closes, once per call. Waiting for [state] leaves nothing.
 */
@Service(Service.Level.PROJECT)
internal class ProjectIndex(
  private val project: Project
) : Disposable {
  private val tracked = IndexStates { !DumbService.isDumb(project) }

  /** Follows the project's index; [current] is what to read it with. */
  val state: StateFlow<IndexState> = tracked.states

  init {
    project.messageBus.connect(this).subscribe(
      DumbService.DUMB_MODE,
      object : DumbService.DumbModeListener {
        override fun enteredDumbMode() {
          tracked.refresh()
        }

        override fun exitDumbMode() {
          tracked.refresh()
        }
      }
    )
    // The index may have come or gone between the first look and the listening
    tracked.refresh()
  }

  /** The state now, also when the event that tells of it is still on its way. */
  fun current(): IndexState = tracked.refresh()

  /** What [read] returns in one read action, or null when there is no index then. A write restarts it, so it only reads. */
  suspend fun <Found : Any> readNow(read: () -> Found): Found? {
    // `readAction` looks at this too, but detekt, resolving only the libraries it ships with, cannot see that it suspends
    currentCoroutineContext().ensureActive()
    return readAction {
      // No write lock, no dumb mode: what is true at the start holds until the read action ends
      when {
        DumbService.isDumb(project) -> null
        else -> read()
      }
    }
  }

  /** What [read] finds once there is an index, waiting for one up to [limit]; see [readOnceIndexed]. */
  suspend fun <Found : Any> readWithin(
    limit: Duration,
    read: suspend () -> Found?
  ): Found? = readOnceIndexed(limit, tracked::awaitIndex, read)

  override fun dispose() = Unit
}
