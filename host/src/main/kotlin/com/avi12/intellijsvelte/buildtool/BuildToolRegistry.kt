package com.avi12.intellijsvelte.buildtool

import com.intellij.openapi.Disposable
import com.intellij.openapi.components.Service
import com.intellij.openapi.externalSystem.autoimport.ExternalSystemProjectTracker
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer

/** The build tools registered with the IDE for one project. Used on the UI thread only. */
@Service(Service.Level.PROJECT)
internal class BuildToolRegistry(
  private val project: Project
) : Disposable {
  private val registered = mutableMapOf<String, Pair<HostProjectAware, Disposable>>()

  fun set(wanted: List<BuildToolSpec>) {
    val changes = planChanges(registered.mapValues { it.value.first.spec }, wanted)
    changes.removed.forEach { provider -> registered.remove(provider)?.let { Disposer.dispose(it.second) } }
    changes.updated.forEach { spec ->
      registered[spec.provider]?.first?.let {
        it.spec = spec
        it.settingsFilesChanged()
      }
    }
    changes.added.forEach(::register)
  }

  override fun dispose() = registered.clear()

  private fun register(spec: BuildToolSpec) {
    val aware = HostProjectAware(project, spec)
    val life = Disposer.newDisposable(this, spec.provider)
    val tracker = ExternalSystemProjectTracker.getInstance(project)
    tracker.register(aware, life)
    tracker.activate(aware.projectId)
    registered[spec.provider] = aware to life
  }
}
