package com.avi12.intellijsvelte.run

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.ide.HostSettings
import com.intellij.execution.configurations.ConfigurationFactory
import com.intellij.execution.configurations.ConfigurationType
import com.intellij.execution.configurations.RunConfiguration
import com.intellij.icons.AllIcons
import com.intellij.openapi.project.Project
import javax.swing.Icon

private object RunSettings {
  val specs: Map<String, RunSpec> by HostSettings.derived {
    RunSpec.parseAll(HostSettings.valueOf(RUN_CONFIGURATIONS_PROPERTY))
  }
}

/**
 * The description of one type, read at each question so an edit applies live. The last one read is kept: the IDE
 * still asks a type's id as it removes it, by when a development run may have removed its settings.
 */
internal class RunSpecHandle(
  private val type: String
) {
  @Volatile
  private var last: RunSpec? = null

  val spec: RunSpec
    get() =
      RunSettings.specs[type]?.also { last = it }
        ?: last
        ?: error("intellij-svelte.properties does not describe the run configuration $type: rebuild the plugin")
}

/** The type of run configuration an extension of the plugin registered, by its entrypoint's name. */
internal fun configurationTypeOf(type: String): HostConfigurationType =
  ConfigurationType.CONFIGURATION_TYPE_EP.extensionList
    .filterIsInstance<HostConfigurationType>()
    .firstOrNull { it.type == type }
    ?: error("no run configuration type is registered for $type.run")

/**
 * A type of run configuration the app fills. `plugin.xml` cannot tell one shared class which type it is, so the
 * build writes a subclass per `.run.ts` file that only names it; the rest is read from the settings at each
 * question, so an edit of the name or icon applies live.
 */
open class HostConfigurationType(
  internal val type: String
) : ConfigurationType,
  HostExtension {
  private val factory = HostConfigurationFactory(this)

  private val handle = RunSpecHandle(type)

  internal val spec: RunSpec get() = handle.spec

  override fun getDisplayName(): String = spec.name

  override fun getConfigurationTypeDescription(): String = spec.description

  override fun getIcon(): Icon = spec.icon?.let(IconResolver::resolve) ?: AllIcons.RunConfigurations.Application

  override fun getId(): String = spec.id

  override fun getConfigurationFactories(): Array<ConfigurationFactory> = arrayOf(factory)
}

internal class HostConfigurationFactory(
  private val configurationType: HostConfigurationType
) : ConfigurationFactory(configurationType) {
  override fun getId(): String = configurationType.id

  // The IDE locks the settings of a configuration that says no for as long as the project has no index
  override fun isEditableInDumbMode(): Boolean = true

  override fun createTemplateConfiguration(project: Project): RunConfiguration =
    HostRunConfiguration(project, this, configurationType.type)
}
