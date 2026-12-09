package com.avi12.intellijsvelte.folding

import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.foldAgain
import com.avi12.intellijsvelte.language.providers.ProviderAnswers
import com.intellij.openapi.components.Service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile

/** The folding ranges of the project's files as the app gave them. */
@Service(Service.Level.PROJECT)
internal class FoldingRanges(
  private val project: Project
) {
  private val answers = ProviderAnswers(project, LanguageKind.FOLDING, REMEMBERED, FoldRange::parseAll)

  fun of(
    file: VirtualFile,
    document: Document,
    canWait: Boolean
  ): List<FoldRange> = answers.forPass(file, document, canWait, TIMEOUT_MS) { foldAgain(project) }

  private companion object {
    const val REMEMBERED = 256
    const val TIMEOUT_MS = 1000L
  }
}
