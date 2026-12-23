package com.avi12.intellijsvelte.templates

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.openapi.module.ModuleType
import javax.swing.Icon

/**
 * The type of the modules a template creates. IntelliJ IDEA's New Project wizard lists the builder of every module
 * type among its generators, which is how a template appears there.
 */
open class HostModuleType(
  id: String,
  private val template: String
) : ModuleType<HostModuleBuilder>(id),
  HostExtension {
  override fun createModuleBuilder() = HostModuleBuilder(this, template)

  override fun getName(): String = ProjectTemplates.titleOf(template)

  override fun getDescription(): String = ProjectTemplates.descriptionOf(template).orEmpty()

  override fun getNodeIcon(isOpened: Boolean): Icon = ProjectTemplates.iconOf(template)
}
