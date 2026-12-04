package com.avi12.intellijsvelte.dev.resources

import com.avi12.intellijsvelte.dev.openProjects
import com.avi12.intellijsvelte.language.grammar.isGrammarChange
import com.avi12.intellijsvelte.language.syntax.GrammarParserDefinition
import com.intellij.lang.LanguageParserDefinitions
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.WriteAction
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.EditorFactory
import com.intellij.openapi.editor.ex.EditorEx
import com.intellij.openapi.editor.highlighter.EditorHighlighterFactory
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.fileTypes.LanguageFileType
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

private fun isParsedHere(file: VirtualFile): Boolean {
  val language = (file.fileType as? LanguageFileType)?.language ?: return false
  return LanguageParserDefinitions.INSTANCE.forLanguage(language) is GrammarParserDefinition
}

/** Parses the open files of this plugin's grammars again, and has their editors lex them anew. */
private fun reparseOpenFiles(project: Project) {
  val files = FileEditorManager.getInstance(project).openFiles.filter(::isParsedHere)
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
