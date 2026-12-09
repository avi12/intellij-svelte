package com.avi12.intellijsvelte.colors

import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.DocumentAnswers
import com.avi12.intellijsvelte.language.documents.ProviderAnswer
import com.intellij.openapi.components.Service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile

/** The colors of each document, by the provider that found them. */
@Service(Service.Level.PROJECT)
internal class DocumentPalettes(
  project: Project
) {
  private val answers = DocumentAnswers(project, LanguageKind.COLORS, DocumentColor::parseAll)

  /** Needs read access; see `DocumentAnswers.of`. */
  fun of(
    file: VirtualFile,
    document: Document
  ): List<ProviderAnswer<DocumentColor>> = answers.of(file, document)
}
