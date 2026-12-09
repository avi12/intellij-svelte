package com.avi12.intellijsvelte.markers

import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.providers.ProviderAnswers
import com.intellij.codeInsight.daemon.DaemonCodeAnalyzer
import com.intellij.openapi.components.Service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile

/** The line markers of the project's files as the app gave them. */
@Service(Service.Level.PROJECT)
internal class LineMarkers(
  private val project: Project
) {
  private val answers = ProviderAnswers(project, LanguageKind.MARKERS, REMEMBERED, LineMarker::parseAll)

  fun of(
    file: VirtualFile,
    document: Document,
    canWait: Boolean
  ): List<LineMarker> =
    answers.forPass(file, document, canWait, TIMEOUT_MS) {
      DaemonCodeAnalyzer.getInstance(project).restart("line markers arrived")
    }

  private companion object {
    const val REMEMBERED = 256
    const val TIMEOUT_MS = 2000L
  }
}
