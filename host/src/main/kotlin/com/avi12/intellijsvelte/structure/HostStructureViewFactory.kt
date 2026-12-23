package com.avi12.intellijsvelte.structure

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.LanguageKind
import com.intellij.ide.structureView.StructureViewBuilder
import com.intellij.ide.structureView.StructureViewModel
import com.intellij.ide.structureView.TreeBasedStructureViewBuilder
import com.intellij.lang.LanguageStructureViewBuilder
import com.intellij.lang.PsiStructureViewFactory
import com.intellij.openapi.editor.Editor
import com.intellij.psi.PsiFile

/**
 * The Structure tool window of a file a structure provider covers. Registered ahead of the language's own factory,
 * so a file no provider covers is handed on to that one.
 */
class HostStructureViewFactory :
  PsiStructureViewFactory,
  HostExtension {
  override fun getStructureViewBuilder(psiFile: PsiFile): StructureViewBuilder? {
    val file = psiFile.originalFile.virtualFile
    val isCovered = file != null && LanguageKind.STRUCTURE.covering(psiFile.project, file.path).isNotEmpty()
    if (!isCovered) {
      return LanguageStructureViewBuilder
        .getInstance()
        .allForLanguage(psiFile.language)
        .firstOrNull { it !is HostStructureViewFactory }
        ?.getStructureViewBuilder(psiFile)
    }
    return object : TreeBasedStructureViewBuilder() {
      override fun createStructureViewModel(editor: Editor?): StructureViewModel =
        HostStructureViewModel(psiFile, editor)
    }
  }
}
