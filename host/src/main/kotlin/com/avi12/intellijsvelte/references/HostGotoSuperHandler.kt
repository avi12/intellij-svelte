package com.avi12.intellijsvelte.references

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.markers.navigate
import com.intellij.codeInsight.CodeInsightActionHandler
import com.intellij.codeInsight.hint.HintManager
import com.intellij.lang.CodeInsightActions
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.progress.ProgressManager
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiFile

/**
 * Go to Super Method on a `super` link of the app, in a file of any language. It is registered for every language
 * ahead of the language's own handler, which it hands the action to where no provider covers the file or no `super`
 * link is under the caret. The links are waited for under a cancellable progress, never by blocking the UI thread.
 */
class HostGotoSuperHandler :
  CodeInsightActionHandler,
  HostExtension {
  override fun invoke(
    project: Project,
    editor: Editor,
    file: PsiFile
  ) {
    val found = superLinks(project, editor, file)
    if (found.isNotEmpty()) {
      navigate(project, null, found.map { it.target })
      return
    }
    val delegate =
      CodeInsightActions.GOTO_SUPER
        .allForLanguage(file.language)
        .firstOrNull { it !is HostGotoSuperHandler }
    delegate?.invoke(project, editor, file) ?: HintManager.getInstance().showInformationHint(editor, NOTHING)
  }

  override fun startInWriteAction(): Boolean = false

  private fun superLinks(
    project: Project,
    editor: Editor,
    psiFile: PsiFile
  ): List<ReferenceLink> {
    val file = psiFile.originalFile.virtualFile ?: return emptyList()
    if (LanguageKind.REFERENCES.covering(project, file.path).isEmpty()) {
      return emptyList()
    }
    val offset = editor.caretModel.offset
    val links = project.service<ReferenceLinks>()
    val asked = links.request(file, editor.document)
    val found =
      ProgressManager.getInstance().runProcessWithProgressSynchronously<List<ReferenceLink>, RuntimeException>(
        { links.await(asked, TIMEOUT_MS, ReferenceRole.SUPER) },
        TITLE,
        true,
        project
      )
    return found.filter { it.contains(offset) }
  }

  private companion object {
    const val TIMEOUT_MS = 2000L
    const val TITLE = "Finding the super method"
    const val NOTHING = "No super method here"
  }
}
