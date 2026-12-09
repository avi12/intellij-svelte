package com.avi12.intellijsvelte.references

import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.providers.Asked
import com.avi12.intellijsvelte.language.providers.ProviderAnswers
import com.intellij.openapi.components.Service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile

/** The links of the project's files as the app found them, kept per file, provider and document version. */
@Service(Service.Level.PROJECT)
internal class ReferenceLinks(
  project: Project
) {
  private val answers = ProviderAnswers(project, LanguageKind.REFERENCES, REMEMBERED, ReferenceLink::parseAll)

  /**
   * The links of a document if the app already answered for this version of it, else none for now: the question
   * is sent, and a later call finds the answer. Never waits, so it is safe wherever references are asked for.
   * Needs read access.
   */
  fun known(
    file: VirtualFile,
    document: Document
  ): List<ReferenceLink> = answers.known(file, document)

  /** Asks every provider that covers the file, unless it was asked for this version already. Needs read access. */
  fun request(
    file: VirtualFile,
    document: Document
  ): List<Asked<ReferenceLink>> = answers.request(file, document)

  /**
   * What was asked for, waiting for the app up to [timeoutMs] in all and giving up when the caller's progress is
   * cancelled. Not for the UI thread, and not inside a read action a write would have to wait for.
   */
  fun await(
    asked: List<Asked<ReferenceLink>>,
    timeoutMs: Long
  ): List<ReferenceLink> = answers.await(asked, timeoutMs)

  private companion object {
    const val REMEMBERED = 2048
  }
}
