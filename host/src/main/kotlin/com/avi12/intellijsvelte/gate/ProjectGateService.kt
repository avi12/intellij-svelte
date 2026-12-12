package com.avi12.intellijsvelte.gate

import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.language.providers.ProviderChanges
import com.intellij.ide.trustedProjects.TrustedProjects
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.runReadActionBlocking
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.guessProjectDir
import com.intellij.openapi.roots.ProjectRootManager
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.openapi.vfs.VirtualFileManager
import com.intellij.openapi.vfs.newvfs.BulkFileListener
import com.intellij.openapi.vfs.newvfs.events.VFileEvent

/**
 * Whether the plugin is active in this project: the config's `activeWhen` checked against the project's
 * `package.json` files and files. The answer is kept until a file that could change it changes, so asking is free
 * and any thread may ask; with no `activeWhen` the plugin is active everywhere.
 */
@Service(Service.Level.PROJECT)
class ProjectGateService(
  private val project: Project
) : Disposable {
  private val gate: ProjectGate? by HostSettings.derived { ProjectGate.parse(HostSettings.valueOf(PROPERTY)) }

  @Volatile
  private var isKnownActive: Boolean? = null

  @Volatile
  private var isLastAnswerActive: Boolean? = null

  init {
    project.messageBus.connect(this).subscribe(
      VirtualFileManager.VFS_CHANGES,
      object : BulkFileListener {
        override fun after(events: List<VFileEvent>) {
          val watched = gate?.watchedPaths.orEmpty()
          if (events.any { event -> watched.any { event.path.endsWith("/$it") } }) {
            isKnownActive = null
          }
        }
      }
    )
  }

  val isActive: Boolean
    get() {
      val current = gate ?: return true
      return isKnownActive ?: runReadActionBlocking { current.isActive(facts()) }.also(::remember)
    }

  /** An answer that differs from the last one means editors drew (or skipped) the app's answers on a wrong guess. */
  private fun remember(isActive: Boolean) {
    isKnownActive = isActive
    val isPreviousAnswerActive = isLastAnswerActive
    isLastAnswerActive = isActive
    val isMetSet = isPreviousAnswerActive != null && isPreviousAnswerActive != isActive
    if (isMetSet) {
      project.service<ProviderChanges>().changed()
    }
  }

  /** Whether trusting the project could still make the plugin active. */
  val isAwaitingTrust: Boolean
    get() = gate?.isTrustRequired == true && !TrustedProjects.isProjectTrusted(project)

  /**
   * Runs [start] now, or, for a plugin that waits for trust in a project not trusted yet, once the user trusts it.
   */
  fun onceAllowedToRun(start: () -> Unit) {
    if (!isAwaitingTrust) {
      start()
      return
    }
    onTrustOf(project, this) {
      isKnownActive = null
      start()
    }
  }

  override fun dispose() = Unit

  private fun roots(): List<VirtualFile> =
    (
      ProjectRootManager
        .getInstance(
          project
        ).contentRoots
        .toList() + listOfNotNull(project.guessProjectDir())
    ).distinct()

  private fun facts() =
    object : ProjectFacts {
      private val roots = roots()
      override val isTrusted: Boolean get() = TrustedProjects.isProjectTrusted(project)
      override val dependencies: Set<String> by lazy {
        roots
          .flatMap(WorkspacePackages::of)
          .mapNotNull { it.findChild(ProjectGate.PACKAGE_JSON) }
          .flatMap { ProjectGate.dependencyNames(String(it.contentsToByteArray(), Charsets.UTF_8)) }
          .toSet()
      }

      override fun hasFile(relativePath: String): Boolean =
        roots.any { it.findFileByRelativePath(relativePath) != null }
    }

  private companion object {
    const val PROPERTY = "activeWhen"
  }
}
