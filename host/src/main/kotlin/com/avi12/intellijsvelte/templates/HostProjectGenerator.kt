package com.avi12.intellijsvelte.templates

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.ProviderSpec
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.facet.ui.ValidationResult
import com.intellij.icons.AllIcons
import com.intellij.notification.Notification
import com.intellij.notification.NotificationType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.components.service
import com.intellij.openapi.module.Module
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectManager
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.platform.DirectoryProjectGenerator
import com.intellij.platform.ProjectGeneratorPeer
import java.nio.file.Path
import javax.swing.Icon

private const val TEMPLATES_KEY = "projectTemplates"

/** What `intellij-svelte.properties` says of every project template; read again when `dev` applies an edit. */
private object ProjectTemplates {
  private val specs by HostSettings.derived { ProviderSpec.parseAll(HostSettings.valueOf(TEMPLATES_KEY)) }

  fun textOf(
    template: String,
    field: String
  ): String? =
    specs
      .firstOrNull { it.provider == template }
      ?.settings
      ?.member(field)
      ?.stringOrNull()
}

/**
 * A template of the New Project wizard. `plugin.xml` cannot tell one shared class which template it is, so the build
 * writes a subclass per template that only names it. The files come from the app once the project exists, and the
 * wizard never waits for them.
 */
open class HostProjectGenerator(
  private val template: String
) : DirectoryProjectGenerator<Unit> {
  override fun getName(): String = ProjectTemplates.textOf(template, Field.TITLE) ?: template

  override fun getDescription(): String? = ProjectTemplates.textOf(template, Field.DESCRIPTION)

  override fun getLogo(): Icon =
    ProjectTemplates.textOf(template, Field.ICON)?.let(IconResolver::resolve) ?: AllIcons.Nodes.Module

  override fun validate(baseDirectoryPath: String): ValidationResult = ValidationResult.OK

  override fun createPeer(): ProjectGeneratorPeer<Unit> = HostProjectPeer(template)

  override fun generateProject(
    project: Project,
    baseDirectory: VirtualFile,
    settings: Unit,
    module: Module
  ) {
    val host = ProjectManager.getInstance().defaultProject.service<HostService>()
    host.ensureStarted()
    val folder = baseDirectory.toNioPath()
    val request = jsonObject(Field.TEMPLATE to template.toJson(), Field.DIRECTORY to folder.toString().toJson())
    host.messenger.request(MessageType.GENERATE_TEMPLATE, request).whenComplete { answer, failure ->
      ApplicationManager.getApplication().invokeLater(
        { finish(project, folder, answer, failure) },
        ModalityState.nonModal(),
        project.disposed
      )
    }
  }

  private fun finish(
    project: Project,
    folder: Path,
    answer: JsonValue?,
    failure: Throwable?
  ) {
    runCatching {
      failure?.let { throw it }
      val files = TemplateFile.parseAll((answer ?: JsonNull).member(Field.FILES))
      TemplateWriter.write(project, folder, files, canReplace = true)
    }.onFailure {
      Notification(HostSettings.notificationGroup, getName(), describeFailure(it), NotificationType.ERROR)
        .notify(project)
    }
  }
}
