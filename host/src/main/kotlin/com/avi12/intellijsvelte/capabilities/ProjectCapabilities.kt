package com.avi12.intellijsvelte.capabilities

import com.intellij.openapi.Disposable
import com.intellij.openapi.application.readAction
import com.intellij.openapi.components.Service
import com.intellij.openapi.project.Project
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.StateFlow
import kotlin.time.Duration

/**
 * What the project has right now, of the things a project may lack (the names of `Capability`), and the one way to use
 * them: no other code decides whether one is there. Nothing here waits without the caller's limit.
 *
 * The platform's own `waitForSmartMode` and `smartReadAction` leave a callback behind when their caller gives up,
 * which in a project that never gets an index stays until it closes, once per call. Waiting here leaves nothing.
 */
@Service(Service.Level.PROJECT)
internal class ProjectCapabilities(
  project: Project
) : Disposable {
  private val sources = capabilitySources(project).associateBy { it.capability }

  /** Each is followed from its first use on, so what a plugin never asks about is never looked for. */
  private val followed =
    sources.mapValues { (_, source) -> lazy { CapabilityStates(source).also { it.follow(this) } } }

  /** The capabilities that come and go while the project is open. */
  private val changing: List<String> = sources.values.filter { it.listen != null }.map { it.capability }

  private fun sourceOf(capability: String): CapabilitySource =
    requireNotNull(sources[capability]) { "No capability is named $capability" }

  private fun statesOf(capability: String): CapabilityStates = followed.getValue(sourceOf(capability).capability).value

  /** Whether the project has it now. From any thread; what it says of the index holds until the read action ends. */
  fun has(capability: String): Boolean = sourceOf(capability).whyMissing() == null

  /** Fails naming [capability] when the project does not have it now. */
  fun require(capability: String) = statesOf(capability).require()

  /** The state now, also when the event that tells of it is still on its way. */
  fun current(capability: String): CapabilityState = statesOf(capability).refresh()

  /** The states from now on of each capability that comes and goes, by its name, for whoever acts on a change. */
  fun changingStates(): Map<String, StateFlow<CapabilityState>> = changing.associateWith { statesOf(it).states }

  /**
   * How often the project got something it lacked, whichever capability it was. An answer kept from before the last time
   * may be one that could not look, so it is out of date. One that went away changes nothing: what was found with it
   * still holds. Cheap enough to ask as the IDE draws.
   */
  val arrivals: Int
    get() = changing.sumOf { statesOf(it).states.value.arrivals }

  /**
   * What [read] returns in one read action, which fails when the project lacks [capability]. A write restarts it, so
   * it only reads.
   */
  suspend fun <Found> read(
    capability: String,
    read: () -> Found
  ): Found {
    // `readAction` looks at this too, but detekt, resolving only the libraries it ships with, cannot see that it
    // suspends
    currentCoroutineContext().ensureActive()
    return readAction {
      // An index that is there at the start stays until the read action ends: no write lock, no dumb mode
      require(capability)
      read()
    }
  }

  /**
   * What [work] returns, waiting up to [limit] for [capability] whenever the project lacks it:
   * [CapabilityStates.within].
   */
  suspend fun <Found> within(
    capability: String,
    limit: Duration,
    work: suspend () -> Found
  ): Found = statesOf(capability).within(limit, work)

  override fun dispose() = Unit
}
