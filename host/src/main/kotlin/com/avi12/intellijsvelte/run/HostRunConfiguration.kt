package com.avi12.intellijsvelte.run

import com.avi12.intellijsvelte.run.tests.HostTestState
import com.intellij.execution.Executor
import com.intellij.execution.configurations.ConfigurationFactory
import com.intellij.execution.configurations.LocatableConfigurationBase
import com.intellij.execution.configurations.RunConfiguration
import com.intellij.execution.configurations.RunProfileState
import com.intellij.execution.configurations.RuntimeConfigurationError
import com.intellij.execution.runners.ExecutionEnvironment
import com.intellij.openapi.options.SettingsEditor
import com.intellij.openapi.project.Project
import org.jdom.Element

private const val STORED_ELEMENT = "intellij-svelte-options"

/**
 * One configuration: its options are kept as the JSON the app's schema describes, in the element the IDE saves the
 * configuration to, so no class is written per type and a changed schema reads what was saved before.
 */
internal class HostRunConfiguration(
  project: Project,
  factory: ConfigurationFactory,
  val type: String
) : LocatableConfigurationBase<Element>(project, factory, null) {
  var storedOptions: String = NO_OPTIONS

  /** Why the editor said the configuration cannot run; not saved, as the app checks again when it runs. */
  var problem: String? = null

  override fun readExternal(element: Element) {
    super.readExternal(element)
    storedOptions = element.getChild(STORED_ELEMENT)?.text ?: NO_OPTIONS
  }

  override fun writeExternal(element: Element) {
    super.writeExternal(element)
    element.addContent(Element(STORED_ELEMENT).setText(storedOptions))
  }

  override fun getConfigurationEditor(): SettingsEditor<out RunConfiguration> {
    val surface = configurationTypeOf(type).spec.editorSurface ?: return EmptyRunSettingsEditor()
    return HostRunSettingsEditor(project, surface)
  }

  override fun checkConfiguration() {
    problem?.let { throw RuntimeConfigurationError(it) }
  }

  override fun suggestedName(): String = configurationTypeOf(type).spec.name

  override fun getState(
    executor: Executor,
    environment: ExecutionEnvironment
  ): RunProfileState {
    val tests = configurationTypeOf(type).spec.tests ?: return HostRunState(environment, this)
    return HostTestState(environment, this, tests)
  }
}
