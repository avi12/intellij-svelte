package com.avi12.intellijsvelte.dev.resources

import com.avi12.intellijsvelte.dev.pluginLoader
import com.avi12.intellijsvelte.language.grammar.isGrammarChange
import com.avi12.intellijsvelte.projects.openProjects
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.WriteAction
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.EditorFactory
import com.intellij.openapi.editor.ex.EditorEx
import com.intellij.openapi.editor.highlighter.EditorHighlighterFactory
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.util.FileContentUtilCore

private fun generations(): GrammarGenerations = ApplicationManager.getApplication().service<GrammarGenerations>()

/** Which edit of the grammars the tables are of; always the first outside a development run. */
internal fun grammarGeneration(): Int {
  val isBuilt = DevResources.folder == null
  if (isBuilt) {
    return 0
  }
  return generations().current
}

/**
 * Whether the file is of a language of this plugin: the ones that parse here now, and the ones that just lost their
 * grammar, whose new file type is this plugin's too.
 */
private fun isOfThisPlugin(file: VirtualFile): Boolean = file.fileType.javaClass.classLoader === pluginLoader

/** Parses the open files of this plugin's languages again, and has their editors lex them anew. */
private fun reparseOpenFiles(project: Project) {
  val files = project.service<FileEditorManager>().openFiles.filter(::isOfThisPlugin)
  if (files.isEmpty()) {
    return
  }
  WriteAction.run<RuntimeException> { FileContentUtilCore.reparseFiles(files) }
  val highlighters = EditorHighlighterFactory.getInstance()
  for (editor in EditorFactory.getInstance().allEditors) {
    val file = editor.virtualFile ?: continue
    val isReparsed = editor.project == project && file in files
    if (isReparsed) {
      (editor as? EditorEx)?.highlighter = highlighters.createEditorHighlighter(project, file)
    }
  }
}

/** After `dev` added, edited or removed a grammar's tables (`grammars/...`), puts the change on screen. */
internal fun reloadSyntaxTrees(changed: List<String>) {
  if (!isGrammarChange(changed)) {
    return
  }
  generations().advance()
  openProjects().forEach(::reparseOpenFiles)
}
