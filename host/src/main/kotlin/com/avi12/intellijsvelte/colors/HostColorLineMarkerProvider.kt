package com.avi12.intellijsvelte.colors

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.codeInsight.daemon.LineMarkerInfo
import com.intellij.codeInsight.daemon.LineMarkerProvider
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.markup.GutterIconRenderer
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiElement
import com.intellij.util.ui.ColorIcon

/**
 * A square of each color a colors provider found, in the gutter of its line; a click opens the IDE's color picker.
 * The app's colors are stretches of text, so each is marked on the leaf element its first character is in.
 */
class HostColorLineMarkerProvider :
  LineMarkerProvider,
  HostExtension {
  override fun getLineMarkerInfo(element: PsiElement): LineMarkerInfo<*>? = null

  override fun collectSlowLineMarkers(
    elements: MutableList<out PsiElement>,
    result: MutableCollection<in LineMarkerInfo<*>>
  ) {
    val psiFile = elements.firstOrNull()?.containingFile ?: return
    // A file of several languages is walked once per language: only the main one marks it
    val isMainTree = psiFile == psiFile.viewProvider.getPsi(psiFile.viewProvider.baseLanguage)
    val file = psiFile.virtualFile
    val document = psiFile.viewProvider.document
    val isUnmarkable = !isMainTree || file == null || document == null
    if (isUnmarkable) {
      return
    }
    val palettes = psiFile.project.service<DocumentPalettes>().of(file, document)
    if (palettes.isEmpty()) {
      return
    }
    for (element in elements.filter { it.firstChild == null }) {
      val range = element.textRange
      for (palette in palettes) {
        palette.items
          .filter { range.contains(it.start) && it.start < range.endOffset }
          .forEach { result.add(markerOf(element, palette.spec.provider, it)) }
      }
    }
  }

  private fun markerOf(
    element: PsiElement,
    provider: String,
    color: DocumentColor
  ): LineMarkerInfo<PsiElement> {
    val marked = TextRange(color.start, color.end.coerceAtMost(element.textRange.endOffset))
    val spelled = CssHex.format(color.color)
    return LineMarkerInfo(
      element,
      marked,
      ColorIcon(ICON_SIZE, color.color),
      { "Pick a color instead of $spelled" },
      { _, clicked -> pickFrom(clicked, provider, color) },
      GutterIconRenderer.Alignment.LEFT,
      { "Color $spelled" }
    )
  }

  private fun pickFrom(
    element: PsiElement,
    provider: String,
    color: DocumentColor
  ) {
    val editor = element.project.service<FileEditorManager>().selectedTextEditor ?: return
    ColorPicking(element.project, editor, provider, color).open()
  }

  private companion object {
    const val ICON_SIZE = 12
  }
}
