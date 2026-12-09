package com.avi12.intellijsvelte.templates

import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.describeFailure
import com.intellij.notification.Notification
import com.intellij.notification.NotificationType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectManager
import java.nio.file.Path

/** Writes a template's files into the new project's [folder]. The app makes them; the wizard never waits for it. */
internal fun generateTemplate(
  project: Project,
  template: String,
  folder: Path
) {
  val host = ProjectManager.getInstance().defaultProject.service<HostService>()
  host.ensureStarted()
  val request = jsonObject(Field.TEMPLATE to template.toJson(), Field.DIRECTORY to folder.toString().toJson())
  host.messenger.request(MessageType.GENERATE_TEMPLATE, request).whenComplete { answer, failure ->
    ApplicationManager.getApplication().invokeLater(
      { finish(project, template, folder, answer, failure) },
      ModalityState.nonModal(),
      project.disposed
    )
  }
}

private fun finish(
  project: Project,
  template: String,
  folder: Path,
  answer: JsonValue?,
  failure: Throwable?
) {
  runCatching {
    failure?.let { throw it }
    val files = TemplateFile.parseAll((answer ?: JsonNull).member(Field.FILES))
    TemplateWriter.write(project, folder, files, canReplace = true)
  }.onFailure {
    val title = ProjectTemplates.titleOf(template)
    Notification(HostSettings.notificationGroup, title, describeFailure(it), NotificationType.ERROR).notify(project)
  }
}
