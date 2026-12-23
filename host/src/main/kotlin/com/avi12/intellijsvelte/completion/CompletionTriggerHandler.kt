package com.avi12.intellijsvelte.completion

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.wire.Field
import com.intellij.codeInsight.AutoPopupController
import com.intellij.codeInsight.editorActions.TypedHandlerDelegate
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiFile

/** Opens the completion list when the user types a character a provider named in `triggerCharacters`. */
class CompletionTriggerHandler :
  TypedHandlerDelegate(),
  HostExtension {
  override fun checkAutoPopup(
    charTyped: Char,
    project: Project,
    editor: Editor,
    file: PsiFile
  ): Result {
    val path = file.originalFile.virtualFile?.path ?: return Result.CONTINUE
    val isTrigger =
      LanguageKind.COMPLETION.covering(project, path).any { spec ->
        spec.settings
          .member(Field.TRIGGER_CHARACTERS)
          .stringOrNull()
          .orEmpty()
          .contains(charTyped)
      }
    if (!isTrigger) {
      return Result.CONTINUE
    }
    AutoPopupController.getInstance(project).scheduleAutoPopup(editor)
    return Result.STOP
  }
}
