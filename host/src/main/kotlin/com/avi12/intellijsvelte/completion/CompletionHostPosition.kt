package com.avi12.intellijsvelte.completion

import com.intellij.codeInsight.completion.CompletionParameters
import com.intellij.lang.injection.InjectedLanguageManager
import com.intellij.openapi.editor.Document
import com.intellij.openapi.vfs.VirtualFile

/**
 * Where completion was asked, in the file on disk. In a script or an expression the IDE completes inside a
 * language fragment (TypeScript in a `.svelte` file), whose file, document and offset are the fragment's own; the
 * providers know only the host file, so the position is translated back to it.
 */
internal class CompletionHostPosition private constructor(
  val file: VirtualFile,
  val document: Document,
  val offset: Int
) {
  companion object {
    fun of(parameters: CompletionParameters): CompletionHostPosition? {
      val original = parameters.originalFile
      val injected = InjectedLanguageManager.getInstance(original.project)
      val host = injected.getTopLevelFile(original)
      val file = host.virtualFile ?: return null
      val isHostOriginal = host === original
      if (isHostOriginal) {
        return CompletionHostPosition(file, parameters.editor.document, parameters.offset)
      }
      val document = host.viewProvider.document ?: return null
      val offset = injected.injectedToHost(original, parameters.offset)
      return CompletionHostPosition(file, document, offset)
    }
  }
}
