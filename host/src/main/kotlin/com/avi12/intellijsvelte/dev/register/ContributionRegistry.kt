package com.avi12.intellijsvelte.dev.register

import com.avi12.intellijsvelte.dev.Contribution
import com.avi12.intellijsvelte.dev.ContributionChange
import com.avi12.intellijsvelte.dev.ContributionKind
import com.avi12.intellijsvelte.dev.openProjects
import com.intellij.openapi.Disposable
import com.intellij.openapi.extensions.PluginDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

/** What one apply did, as `src/dev/reload/live-apply.ts` reads it. */
internal data class ApplyOutcome(
  val registered: Int,
  val disposed: Int,
  val notes: List<String>,
  val errors: List<String>
)

/** The contributions this host registered itself, each under the disposable that takes it back. */
internal class ContributionRegistry(
  private val plugin: PluginDescriptor,
  private val parent: Disposable,
  private val scope: CoroutineScope
) {
  private val registrations = LinkedHashMap<String, Pair<Contribution, Disposable>>()

  val keys: List<String> get() = registrations.keys.toList()

  fun apply(change: ContributionChange): ApplyOutcome {
    for (key in change.disposed) {
      registrations.remove(key)?.let { (_, disposable) -> Disposer.dispose(disposable) }
    }
    val errors =
      change.registered.mapNotNull { contribution ->
        val disposable = Disposer.newDisposable(parent, contribution.label)
        runCatching { register(contribution, disposable, openProjects()) }
          .onSuccess { registrations[contribution.key] = contribution to disposable }
          .onFailure { Disposer.dispose(disposable) }
          .exceptionOrNull()
          ?.let { "${contribution.label}: ${it.message ?: it.javaClass.simpleName}" }
      }
    return ApplyOutcome(change.registered.size - errors.size, change.disposed.size, change.notes, errors)
  }

  /** Takes everything back, last registered first. */
  fun disposeAll() {
    registrations.values.reversed().forEach { (_, disposable) -> Disposer.dispose(disposable) }
    registrations.clear()
  }

  /** A project opened after the contributions were registered gets those that live in a project. */
  fun projectOpened(project: Project) {
    for ((contribution, disposable) in registrations.values.filter { (it, _) -> it.isOfProject }) {
      runCatching { register(contribution, disposable, listOf(project)) }
    }
  }

  private val Contribution.isOfProject: Boolean
    get() = kind == ContributionKind.PROJECT_LISTENER || area == PROJECT_AREA

  private fun register(
    contribution: Contribution,
    disposable: Disposable,
    projects: List<Project>
  ) {
    when (contribution.kind) {
      ContributionKind.EXTENSION -> registerAndStart(contribution, disposable, projects)

      ContributionKind.ACTION -> registerAction(contribution, plugin, disposable)

      ContributionKind.EXTENSION_POINT -> ownPoints.register(contribution, plugin, disposable, projects)

      ContributionKind.APPLICATION_LISTENER,
      ContributionKind.PROJECT_LISTENER -> subscribeListener(contribution, disposable, projects)
    }
  }

  /** The IDE runs a startup activity as a project opens: one of the host's registered later runs now, as then. */
  private fun registerAndStart(
    contribution: Contribution,
    disposable: Disposable,
    projects: List<Project>
  ) {
    val activities = registerExtension(contribution, plugin, disposable, projects).filterIsInstance<StartsWithProject>()
    for (activity in activities) {
      projects.forEach { project -> scope.launch { activity.startWith(project) } }
    }
  }
}
