package com.avi12.intellijsvelte.templates

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.process.onUiThread
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.EDT
import com.intellij.openapi.components.service
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.nio.file.Path

/** What the app says about a wizard step, and the files of a new-file wizard. */
internal fun templateHandlers(context: IdeContext): Map<String, IdeHandler> {
  val project = context.project
  return mapOf(
    MessageType.TEMPLATE_STATE to { data ->
      val template = data.requireString(Field.TEMPLATE)
      val error = data.member(Field.ERROR).stringOrNull()
      // The New Project dialog is modal: this must reach it while it is open
      onUiThread(project) { project.service<TemplateStates>().update(template, error) }
      JsonNull
    },
    MessageType.WRITE_TEMPLATE_FILES to { data ->
      val folder = Path.of(data.requireString(Field.DIRECTORY))
      val files = TemplateFile.parseAll(data.member(Field.FILES))
      withContext(Dispatchers.EDT) { TemplateWriter.write(project, folder, files, canReplace = false) }
      JsonNull
    }
  )
}
