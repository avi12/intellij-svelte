package com.avi12.intellijsvelte.editoractions

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.codeInsight.editorActions.smartEnter.SmartEnterProcessor
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiFile

/**
 * Complete Current Statement (Ctrl+Shift+Enter) through the providers' `smartEnter`, for files of any language: it
 * takes the action only where such a provider covers the file, and the edits come when the app answers.
 */
class HostSmartEnterProcessor :
  SmartEnterProcessor(),
  HostExtension {
  override fun process(
    project: Project,
    editor: Editor,
    psiFile: PsiFile
  ): Boolean {
    val isCovered = providersWith(project, psiFile, EditorHook.SMART_ENTER).isNotEmpty()
    if (isCovered) {
      project.service<EditorActionRequests>().after(editor, psiFile, EditorHook.SMART_ENTER)
    }
    return isCovered
  }
}
