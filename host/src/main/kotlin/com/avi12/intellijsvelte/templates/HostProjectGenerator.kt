package com.avi12.intellijsvelte.templates

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.facet.ui.ValidationResult
import com.intellij.openapi.module.Module
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.platform.DirectoryProjectGenerator
import com.intellij.platform.ProjectGeneratorPeer
import javax.swing.Icon

/**
 * A template of the New Project wizard of the small IDEs. `plugin.xml` cannot tell one shared class which template it
 * is, so the build writes a subclass per template that only names it.
 */
open class HostProjectGenerator(
  private val template: String
) : DirectoryProjectGenerator<Unit>,
  HostExtension {
  override fun getName(): String = ProjectTemplates.titleOf(template)

  override fun getDescription(): String? = ProjectTemplates.descriptionOf(template)

  override fun getLogo(): Icon = ProjectTemplates.iconOf(template)

  override fun validate(baseDirectoryPath: String): ValidationResult = ValidationResult.OK

  override fun createPeer(): ProjectGeneratorPeer<Unit> = HostProjectPeer(template)

  override fun generateProject(
    project: Project,
    baseDirectory: VirtualFile,
    settings: Unit,
    module: Module
  ) = generateTemplate(project, template, baseDirectory.toNioPath())
}
