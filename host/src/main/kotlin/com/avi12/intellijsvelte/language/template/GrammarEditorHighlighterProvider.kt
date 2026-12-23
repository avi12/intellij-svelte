package com.avi12.intellijsvelte.language.template

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.syntax.HostGrammar
import com.intellij.openapi.editor.colors.EditorColorsScheme
import com.intellij.openapi.editor.ex.util.LayerDescriptor
import com.intellij.openapi.editor.ex.util.LayeredLexerEditorHighlighter
import com.intellij.openapi.editor.highlighter.EditorHighlighter
import com.intellij.openapi.fileTypes.EditorHighlighterProvider
import com.intellij.openapi.fileTypes.FileType
import com.intellij.openapi.fileTypes.SyntaxHighlighterFactory
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.tree.IElementType

private class GrammarLayeredHighlighter(
  grammar: HostGrammar,
  project: Project?,
  file: VirtualFile?,
  colors: EditorColorsScheme
) : LayeredLexerEditorHighlighter(
    SyntaxHighlighterFactory.getSyntaxHighlighter(grammar.language, project, file),
    colors
  ) {
  init {
    val tables = grammar.tables
    tables.editing.template?.let { template ->
      val content: IElementType = grammar.tokenType(tables.tokens[template.content])
      val other = SyntaxHighlighterFactory.getSyntaxHighlighter(dataLanguageOf(template.language), project, file)
      registerLayer(content, LayerDescriptor(other, ""))
    }
  }
}

/** The editor's colors of a parsed language, with the other language's inside a template's content tokens. */
open class GrammarEditorHighlighterProvider(
  private val grammar: HostGrammar
) : EditorHighlighterProvider,
  HostExtension {
  override fun getEditorHighlighter(
    project: Project?,
    fileType: FileType,
    virtualFile: VirtualFile?,
    colors: EditorColorsScheme
  ): EditorHighlighter = GrammarLayeredHighlighter(grammar, project, virtualFile, colors)
}
