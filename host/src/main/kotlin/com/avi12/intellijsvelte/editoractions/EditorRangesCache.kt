package com.avi12.intellijsvelte.editoractions

import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.providers.ProviderAnswers
import com.intellij.openapi.components.Service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiFile

/** The selection ranges and statements of the project's files, asked once per document version, never waited for. */
@Service(Service.Level.PROJECT)
internal class EditorRangesCache(
  project: Project
) {
  private val answers = ProviderAnswers(project, LanguageKind.EDITOR_ACTIONS, REMEMBERED, EditorRanges::parseAll)

  /**
   * What has arrived for this version of [file], merged over its providers; the rest is asked for, and the next
   * Extend Selection or Move Statement finds it. Needs read access.
   */
  fun known(
    file: PsiFile,
    document: Document,
    hook: EditorHook
  ): EditorRanges {
    val virtualFile = file.originalFile.virtualFile ?: return EditorRanges.NONE
    if (providersWith(file.project, file, hook).isEmpty()) {
      return EditorRanges.NONE
    }
    val known = answers.known(virtualFile, document)
    return EditorRanges(known.flatMap { it.selection }, known.flatMap { it.statements })
  }

  private companion object {
    const val REMEMBERED = 128
  }
}
