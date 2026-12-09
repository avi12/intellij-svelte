package com.avi12.intellijsvelte.harness

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.IdeTestStep
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.TestField
import com.intellij.ide.GeneralSettings
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.EDT
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.openapi.vfs.VirtualFile
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.nio.file.Path

private suspend fun fileAt(path: String): VirtualFile =
  blocking {
    val file = LocalFileSystem.getInstance().refreshAndFindFileByNioFile(Path.of(path))
    requireNotNull(file) { "The test file $path does not exist" }
  }

private fun editorOf(
  project: Project,
  file: VirtualFile,
  offset: Int? = null
): Editor {
  val descriptor = offset?.let { OpenFileDescriptor(project, file, it) } ?: OpenFileDescriptor(project, file)
  val editor = project.service<FileEditorManager>().openTextEditor(descriptor, true)
  return requireNotNull(editor) { "${file.path} has no text editor" }
}

private fun exitIde() {
  val application = ApplicationManager.getApplication()
  application.invokeLater({
    GeneralSettings.getInstance().isConfirmExit = false
    application.exit()
  }, ModalityState.nonModal())
}

private suspend fun runStep(
  project: Project,
  data: JsonValue
): JsonValue {
  val step = data.requireString(TestField.STEP)
  val isExit = step == IdeTestStep.EXIT
  if (isExit) {
    exitIde()
    return JsonNull
  }
  val file = fileAt(data.requireString(Field.PATH))
  return withContext(Dispatchers.EDT) {
    when (step) {
      IdeTestStep.OPEN -> editorOf(project, file, data.member(Field.OFFSET).intOrNull()).let { JsonNull }
      IdeTestStep.TYPE -> typeInto(editorOf(project, file), data.requireString(Field.TEXT))
      IdeTestStep.ACTION -> runActionIn(editorOf(project, file), data.requireString(Field.ID))
      IdeTestStep.COMPLETE -> startCompletion(project, editorOf(project, file))
      IdeTestStep.COMPLETIONS -> jsonObject(Field.ITEMS to completionsOf(editorOf(project, file)))
      IdeTestStep.HIGHLIGHTS -> jsonObject(Field.ITEMS to highlightsOf(project, editorOf(project, file)))
      IdeTestStep.GUTTERS -> jsonObject(Field.ITEMS to guttersOf(project, editorOf(project, file)))
      IdeTestStep.CLOSE -> project.service<FileEditorManager>().closeFile(file).let { JsonNull }
      else -> error("Unknown test step '$step'")
    }
  }
}

/** What the tests of the plugin (`.ide-test.ts`) do to a real editor. */
internal fun ideTestHandlers(context: IdeContext): Map<String, IdeHandler> =
  mapOf<String, IdeHandler>(
    MessageType.IDE_TEST_STEP to { data -> runStep(context.project, data) }
  )
