package com.avi12.intellijsvelte.dev.register

import com.avi12.intellijsvelte.dev.compat.SwapFailure
import com.avi12.intellijsvelte.dev.compat.SwapFailureReason
import com.avi12.intellijsvelte.dev.compat.addOrUndo
import com.avi12.intellijsvelte.dev.contributions.Contribution
import com.avi12.intellijsvelte.dev.contributions.ContributionChange
import com.avi12.intellijsvelte.dev.contributions.ContributionKind
import com.avi12.intellijsvelte.dev.register.registrars.PROJECT_AREA
import com.avi12.intellijsvelte.dev.register.registrars.ServicePoint
import com.avi12.intellijsvelte.dev.register.registrars.registerAction
import com.avi12.intellijsvelte.dev.register.registrars.registerExtension
import com.avi12.intellijsvelte.dev.register.registrars.subscribeListener
import com.avi12.intellijsvelte.projects.openProjects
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
  val errors: List<String>,
  /** The jar's registrations that are gone now. */
  val withdrawn: List<Contribution> = emptyList(),
  /** Why nothing of the change applied. */
  val failure: SwapFailure? = null
)

private val STRUCTURE_NUDGE =
  Contribution(
    kind = ContributionKind.EXTENSION,
    xml =
      """<lang.psiStructureViewFactory language="IntellijSvelteNone" """ +
        """implementationClass="com.avi12.intellijsvelte.structure.HostStructureViewFactory"/>""",
    isStatic = false,
    point = "com.intellij.lang.psiStructureViewFactory",
    beanClass = "com.intellij.lang.LanguageExtensionPoint"
  )

/** The contributions this host registered itself, each under the disposable that takes it back. */
internal class ContributionRegistry(
  val plugin: PluginDescriptor,
  private val parent: Disposable,
  private val scope: CoroutineScope
) {
  private val registrations = LinkedHashMap<String, Pair<Contribution, Disposable>>()

  val keys: List<String> get() = registrations.keys.toList()

  fun apply(change: ContributionChange): ApplyOutcome {
    val removed =
      change.disposed.mapNotNull { key ->
        registrations.remove(key)?.let { (contribution, disposable) ->
          Disposer.dispose(disposable)
          contribution
        }
      }
    // Before registering, so a changed element never stands beside the jar's old one
    val attempts =
      change.withdrawn.map { it to runCatching { withdrawals.withdraw(it, openProjects()) }.exceptionOrNull() }
    val failures = attempts.mapNotNull { (contribution, failure) -> failure?.let { describe(contribution, it) } }
    val withdrawn = attempts.filter { (_, failure) -> failure == null }.map { (contribution, _) -> contribution }
    val addition = addOrUndo(change.registered, removed.reversed() + withdrawn, ::add, ::remove)
    val errors = addition.failures.map { (contribution, failure) -> describe(contribution, failure) }
    addition.buildChange?.let { buildChange ->
      val lost = addition.lost.map { (contribution, failure) -> describe(contribution, failure) }
      val reason = SwapFailure(SwapFailureReason.APPLY_FAILED, errors.firstOrNull() ?: buildChange.toString())
      return ApplyOutcome(0, 0, emptyList(), lost, withdrawn, reason)
    }
    return ApplyOutcome(
      registered = change.registered.size - errors.size,
      disposed = change.disposed.size + withdrawn.size,
      notes = change.notes,
      errors = failures + errors,
      withdrawn = withdrawn
    )
  }

  private fun remove(contribution: Contribution) {
    registrations.remove(contribution.key)?.let { (_, disposable) -> Disposer.dispose(disposable) }
  }

  private fun add(contribution: Contribution): Throwable? {
    val disposable = Disposer.newDisposable(parent, contribution.label)
    return runCatching { register(contribution, disposable, openProjects()) }
      .onSuccess { registrations[contribution.key] = contribution to disposable }
      .onFailure { Disposer.dispose(disposable) }
      .exceptionOrNull()
  }

  /**
   * The Structure tool window builds its view anew when the structure view factories change, and offers no public call
   * for it: so a factory of no language comes and goes.
   */
  fun rebuildStructureViews() {
    val nudge = Disposer.newDisposable(parent, "structure view rebuild")
    try {
      registerExtension(STRUCTURE_NUDGE, plugin, nudge, emptyList())
    } finally {
      Disposer.dispose(nudge)
    }
  }

  private fun describe(
    contribution: Contribution,
    failure: Throwable
  ): String = "${contribution.label}: ${failure.message ?: failure.javaClass.simpleName}"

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
    get() {
      val isProjectService = point == ServicePoint.PROJECT.pointName
      return kind == ContributionKind.PROJECT_LISTENER || area == PROJECT_AREA || isProjectService
    }

  private fun register(
    contribution: Contribution,
    disposable: Disposable,
    projects: List<Project>
  ) {
    when (contribution.kind) {
      ContributionKind.EXTENSION -> {
        registerAndStart(contribution, disposable, projects)
      }

      ContributionKind.ACTION -> {
        registerAction(contribution, plugin, disposable)
      }

      ContributionKind.EXTENSION_POINT -> {
        ownPoints.register(
          contribution,
          contribution.descriptorOf(plugin),
          disposable,
          projects
        )
      }

      ContributionKind.APPLICATION_LISTENER,
      ContributionKind.PROJECT_LISTENER -> {
        subscribeListener(contribution, disposable, projects)
      }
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
