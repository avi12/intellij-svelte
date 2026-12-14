package com.avi12.intellijsvelte.editoractions

import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiFile

/** The editor-action providers that cover [file] and give [hook]; none for most files, so nothing is asked. */
internal fun providersWith(
  project: Project,
  file: PsiFile,
  hook: EditorHook
): List<ProviderSpec> {
  val name = file.originalFile.virtualFile?.name ?: return emptyList()
  return LanguageKind.EDITOR_ACTIONS.covering(project, name).filter {
    hook.wire in it.settings.member(Field.HOOKS).stringsOrEmpty()
  }
}
