package com.avi12.intellijsvelte.buildsystem

import com.intellij.openapi.Disposable
import com.intellij.openapi.components.PersistentStateComponent
import com.intellij.openapi.externalSystem.model.ProjectSystemId
import com.intellij.openapi.externalSystem.settings.AbstractExternalSystemLocalSettings
import com.intellij.openapi.externalSystem.settings.AbstractExternalSystemSettings
import com.intellij.openapi.externalSystem.settings.ExternalProjectSettings
import com.intellij.openapi.externalSystem.settings.ExternalSystemSettingsListener
import com.intellij.openapi.project.Project
import com.intellij.util.messages.Topic
import com.intellij.util.xmlb.annotations.XCollection
import java.util.concurrent.atomic.AtomicBoolean

/** What the IDE keeps of one linked project: nothing beyond what every external system keeps. */
class HostBuildProjectSettings : ExternalProjectSettings() {
  override fun clone(): HostBuildProjectSettings = HostBuildProjectSettings().also(::copyTo)
}

/** What hears of linked projects of one build system. */
interface HostBuildSettingsListener : ExternalSystemSettingsListener<HostBuildProjectSettings>

/** The linked projects as they are written to disk. */
class HostBuildSettingsState : AbstractExternalSystemSettings.State<HostBuildProjectSettings> {
  private val linked = sortedSetOf<HostBuildProjectSettings>()

  @XCollection(elementTypes = [HostBuildProjectSettings::class])
  override fun getLinkedExternalProjectsSettings(): MutableSet<HostBuildProjectSettings> = linked

  override fun setLinkedExternalProjectsSettings(settings: Set<HostBuildProjectSettings>?) {
    linked.clear()
    settings?.let(linked::addAll)
  }
}

/**
 * Hands what the topic hears to [listener]. Each method is written out: Kotlin's `by` delegation leaves the Java
 * interface's default methods alone, and every method here is one.
 */
private class TopicListener(
  private val listener: ExternalSystemSettingsListener<HostBuildProjectSettings>
) : HostBuildSettingsListener {
  override fun onProjectRenamed(
    oldName: String,
    newName: String
  ) = listener.onProjectRenamed(oldName, newName)

  override fun onProjectsLoaded(settings: Collection<HostBuildProjectSettings>) = listener.onProjectsLoaded(settings)

  override fun onProjectsLinked(settings: Collection<HostBuildProjectSettings>) = listener.onProjectsLinked(settings)

  override fun onProjectsUnlinked(linkedProjectPaths: Set<String>) = listener.onProjectsUnlinked(linkedProjectPaths)

  override fun onBulkChangeStart() = listener.onBulkChangeStart()

  override fun onBulkChangeEnd() = listener.onBulkChangeEnd()
}

/** A topic for each build system, so one's changes never reach another's listeners. */
private fun topicOf(systemId: String): Topic<HostBuildSettingsListener> =
  Topic.create("$systemId settings", HostBuildSettingsListener::class.java)

/** The projects linked to one build system; the build writes a service class per `.buildsystem` entrypoint. */
open class HostBuildSettings(
  project: Project,
  systemId: String
) : AbstractExternalSystemSettings<HostBuildSettings, HostBuildProjectSettings, HostBuildSettingsListener>(
    topicOf(systemId),
    project
  ),
  PersistentStateComponent<HostBuildSettingsState> {
  private val isWatched = AtomicBoolean()

  /**
   * The IDE hangs the auto-reload of a linked project on the build system's extension, and gives it only when a
   * project is linked or the settings are first read. A build system a development run takes out and adds again
   * meets the same settings, so on the second watch each project is linked anew.
   */
  fun relinkWhenWatchedAgain() {
    val isFirstWatch = isWatched.compareAndSet(false, true)
    if (isFirstWatch) {
      return
    }
    linkedProjectsSettings.toList().forEach {
      unlinkExternalProject(it.externalProjectPath)
      linkProject(it)
    }
  }

  override fun getState(): HostBuildSettingsState = HostBuildSettingsState().also(::fillState)

  override fun loadState(state: HostBuildSettingsState) {
    super<AbstractExternalSystemSettings>.loadState(state)
  }

  override fun subscribe(
    listener: ExternalSystemSettingsListener<HostBuildProjectSettings>,
    parentDisposable: Disposable
  ) {
    doSubscribe(TopicListener(listener), parentDisposable)
  }

  override fun copyExtraSettingsFrom(settings: HostBuildSettings) = Unit

  override fun checkSettings(
    old: HostBuildProjectSettings,
    current: HostBuildProjectSettings
  ) = Unit
}

/** What the IDE keeps of a build system for this machine only: recent tasks and the like. */
open class HostBuildLocalSettings(
  project: Project,
  title: String,
  systemId: String
) : AbstractExternalSystemLocalSettings<AbstractExternalSystemLocalSettings.State>(
    ProjectSystemId(systemId, title),
    project
  ),
  PersistentStateComponent<AbstractExternalSystemLocalSettings.State>
