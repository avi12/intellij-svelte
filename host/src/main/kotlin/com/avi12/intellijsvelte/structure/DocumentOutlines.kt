package com.avi12.intellijsvelte.structure

import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.DocumentAnswers
import com.intellij.openapi.components.Service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile

/** The outline of each document, for the Structure tool window and the breadcrumbs alike. */
@Service(Service.Level.PROJECT)
internal class DocumentOutlines(
  project: Project
) {
  private val answers = DocumentAnswers(project, LanguageKind.STRUCTURE, SymbolNode::parseAll)

  /** The top-level parts of every provider that covers the file. Needs read access; see `DocumentAnswers.of`. */
  fun of(
    file: VirtualFile,
    document: Document
  ): List<SymbolNode> = answers.of(file, document).flatMap { it.items }
}
