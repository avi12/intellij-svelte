package com.avi12.intellijsvelte.spelling

import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.providers.ProviderAnswers
import com.intellij.codeInsight.daemon.DaemonCodeAnalyzer
import com.intellij.openapi.components.Service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile

/** Where the app lets the spellchecker look in the project's files, kept per file, provider and document version. */
@Service(Service.Level.PROJECT)
internal class SpellingAnswers(
  private val project: Project
) {
  private val answers = ProviderAnswers(project, LanguageKind.SPELLING, REMEMBERED, SpellingRanges::parseAll)

  /** Off the UI thread it waits a moment for the app; on it, it takes what has arrived. Needs read access. */
  fun of(
    file: VirtualFile,
    document: Document,
    canWait: Boolean
  ): List<SpellingRanges> =
    answers.forPass(file, document, canWait, TIMEOUT_MS) {
      DaemonCodeAnalyzer.getInstance(project).restart("spelling ranges arrived")
    }

  private companion object {
    const val REMEMBERED = 256
    const val TIMEOUT_MS = 2000L
  }
}
