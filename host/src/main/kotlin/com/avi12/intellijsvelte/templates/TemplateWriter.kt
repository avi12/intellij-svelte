package com.avi12.intellijsvelte.templates

import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VfsUtil
import com.intellij.openapi.vfs.VirtualFile
import java.io.IOException
import java.nio.file.Path
import kotlin.io.path.exists

private const val COMMAND_NAME = "Create from Template"

/**
 * Writes a template's files under [folder] as one undoable command and opens the first one. On the UI thread.
 * Every path is checked before anything is written.
 */
internal object TemplateWriter {
  fun write(
    project: Project,
    folder: Path,
    files: List<TemplateFile>,
    canReplace: Boolean
  ) {
    val targets =
      files.map { file ->
        val target = resolveInside(folder, file.path) ?: error("'${file.path}' is not a file inside $folder")
        val isTaken = !canReplace && target.exists()
        check(!isTaken) { "'$target' already exists, so nothing was created" }
        target to file.content
      }
    val written = mutableListOf<VirtualFile>()
    WriteCommandAction.runWriteCommandAction(project, COMMAND_NAME, null, {
      targets.forEach { (target, content) -> written += create(target, content) }
    })
    written.firstOrNull()?.let { FileEditorManager.getInstance(project).openFile(it, true) }
  }

  private fun create(
    target: Path,
    content: String
  ): VirtualFile {
    val parent =
      VfsUtil.createDirectoryIfMissing(target.parent.toString())
        ?: throw IOException("Cannot create the folder ${target.parent}")
    val file = parent.findOrCreateChildData(this, target.fileName.toString())
    VfsUtil.saveText(file, content)
    return file
  }
}
