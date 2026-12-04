package com.avi12.intellijsvelte.run

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.options.SettingsEditor
import com.intellij.openapi.project.Project
import com.intellij.ui.components.JBPanel
import com.intellij.ui.components.JBScrollPane
import com.intellij.util.ui.JBUI
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger
import javax.swing.JComponent

/** The editors on screen, by surface: the dialog makes one per configuration it shows. */
@Service(Service.Level.PROJECT)
internal class RunEditors {
  private val editors = ConcurrentHashMap<String, HostRunSettingsEditor>()
  private val numbers = AtomicInteger()

  fun nextSurface(prefix: String): String = "$prefix#${numbers.getAndIncrement()}"

  fun add(
    surface: String,
    editor: HostRunSettingsEditor
  ) {
    editors[surface] = editor
  }

  fun remove(surface: String) {
    editors.remove(surface)
  }

  fun require(surface: String): HostRunSettingsEditor =
    editors[surface] ?: error("no run configuration editor is open at $surface")
}

/**
 * The editor of one configuration, drawn by the app's component: a surface that opens with the dialog's page and
 * closes with it. The app tells every change, which the dialog applies or throws away like any other editor's.
 */
internal class HostRunSettingsEditor(
  private val project: Project,
  surfacePrefix: String
) : SettingsEditor<HostRunConfiguration>() {
  private val editors = project.service<RunEditors>()
  private val surface = editors.nextSurface(surfacePrefix)
  private var type: String = surfacePrefix.substringAfter(':')

  @Volatile private var options = NO_OPTIONS

  private var problem: String? = null

  /** What the app asks for as it mounts the component, again after each of its own development runs. */
  fun state(): JsonValue = jsonObject(Field.TYPE to type.toJson(), Field.OPTIONS to optionsValue())

  fun change(
    changed: String,
    found: String?,
    isEdit: Boolean
  ) {
    problem = found
    if (isEdit) {
      options = changed
    }
    fireEditorStateChanged()
  }

  override fun createEditor(): JComponent {
    val host = project.service<HostService>()
    editors.add(surface, this)
    val view = host.surfaces.open(surface)
    host.ensureStarted()
    return JBScrollPane(view.component).apply { border = JBUI.Borders.empty() }
  }

  override fun resetEditorFrom(configuration: HostRunConfiguration) {
    type = configuration.type
    options = configuration.storedOptions
    problem = configuration.problem
    val reset = jsonObject(Field.SURFACE to surface.toJson(), Field.OPTIONS to optionsValue())
    project.service<HostService>().send(MessageType.RESET_RUN_EDITOR, reset)
  }

  override fun applyEditorTo(configuration: HostRunConfiguration) {
    configuration.storedOptions = options
    configuration.problem = problem
  }

  override fun disposeEditor() {
    project.service<HostService>().surfaces.close(surface)
    editors.remove(surface)
  }

  private fun optionsValue(): JsonValue = JsonReader(options).readDocument()
}

/** The editor of a type with no component: there is nothing to set. */
internal class EmptyRunSettingsEditor : SettingsEditor<HostRunConfiguration>() {
  override fun createEditor(): JComponent = JBPanel<JBPanel<*>>()

  override fun resetEditorFrom(configuration: HostRunConfiguration) = Unit

  override fun applyEditorTo(configuration: HostRunConfiguration) = Unit
}
