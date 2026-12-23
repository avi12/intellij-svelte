package com.avi12.intellijsvelte.vcs

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.providers.ProviderChanges
import com.avi12.intellijsvelte.vcs.environment.HostChangeProvider
import com.avi12.intellijsvelte.vcs.environment.HostCheckinEnvironment
import com.avi12.intellijsvelte.vcs.environment.HostRollbackEnvironment
import com.avi12.intellijsvelte.vcs.environment.HostUpdateEnvironment
import com.avi12.intellijsvelte.vcs.history.HostAnnotationProvider
import com.avi12.intellijsvelte.vcs.history.HostDiffProvider
import com.avi12.intellijsvelte.vcs.history.HostHistoryProvider
import com.avi12.intellijsvelte.vcs.requests.BaseContents
import com.avi12.intellijsvelte.vcs.requests.VcsRequests
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.Disposable
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.vcs.AbstractVcs
import com.intellij.openapi.vcs.ProjectLevelVcsManager
import com.intellij.openapi.vcs.VcsKey
import com.intellij.openapi.vcs.annotate.AnnotationProvider
import com.intellij.openapi.vcs.changes.ChangeProvider
import com.intellij.openapi.vcs.changes.VcsDirtyScopeManager
import com.intellij.openapi.vcs.checkin.CheckinEnvironment
import com.intellij.openapi.vcs.diff.DiffProvider
import com.intellij.openapi.vcs.history.VcsHistoryProvider
import com.intellij.openapi.vcs.rollback.RollbackEnvironment
import com.intellij.openapi.vcs.update.UpdateEnvironment
import java.util.concurrent.atomic.AtomicReference

/** A version control of the app; the build writes a subclass per `.vcs` entrypoint. */
open class HostVcs(
  project: Project,
  private val provider: String,
  private val title: String
) : AbstractVcs(project, title),
  HostExtension {
  private val requests = VcsRequests(project, provider)
  internal val contents = BaseContents(project, requests)
  private val changes by lazy { HostChangeProvider(this, requests, contents) }
  private val diffs by lazy { HostDiffProvider(contents) }
  private val checkins by lazy { HostCheckinEnvironment(this, requests) }
  private val updates by lazy { HostUpdateEnvironment(this, requests) }
  private val histories by lazy { HostHistoryProvider(this, requests) }
  private val rollbacks by lazy { HostRollbackEnvironment(this, requests) }
  private val annotations by lazy { HostAnnotationProvider(this, requests) }

  // Activated on a background thread, and deactivated on the UI thread when the project closes
  private val listening = AtomicReference<Disposable?>()

  internal val isActiveHere: Boolean
    get() = LanguageKind.VCS.active(project).any { it.provider == provider }

  override fun getDisplayName(): String = title

  override fun getChangeProvider(): ChangeProvider = changes

  override fun getDiffProvider(): DiffProvider = diffs

  override fun getCheckinEnvironment(): CheckinEnvironment = checkins

  override fun getUpdateEnvironment(): UpdateEnvironment? = updates.takeIf { isOffered(provider, Field.HAS_UPDATE) }

  override fun getVcsHistoryProvider(): VcsHistoryProvider? =
    histories.takeIf { isOffered(provider, Field.HAS_HISTORY) }

  override fun createRollbackEnvironment(): RollbackEnvironment? =
    rollbacks.takeIf { isOffered(provider, Field.HAS_ROLLBACK) }

  override fun getAnnotationProvider(): AnnotationProvider? =
    annotations.takeIf { isOffered(provider, Field.HAS_ANNOTATE) }

  // The app's answers may differ after it swapped its code or said so (`refreshProviders("vcs")`)
  override fun activate() {
    val parent = Disposer.newDisposable("intellij-svelte vcs $provider")
    listening.getAndSet(parent)?.let(Disposer::dispose)
    project.service<ProviderChanges>().listen(parent) { readAgain() }
  }

  override fun deactivate() {
    listening.getAndSet(null)?.let(Disposer::dispose)
  }

  internal companion object {
    /** The key of the version control of this name, for what has no instance of it: the constructor is internal. */
    fun keyFor(name: String): VcsKey = createKey(name)
  }
}

/** Has the Commit window and the gutter ask again. */
internal fun HostVcs.readAgain() {
  contents.clear()
  val dirty = VcsDirtyScopeManager.getInstance(project)
  ProjectLevelVcsManager.getInstance(project).getRootsUnderVcs(this).forEach(dirty::dirDirtyRecursively)
}

private fun isOffered(
  provider: String,
  field: String
): Boolean =
  LanguageKind.VCS.providers
    .firstOrNull { it.provider == provider }
    ?.settings
    ?.member(field)
    ?.booleanOrNull() == true
