package com.avi12.intellijsvelte.markers

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.gutter.GutterNavigation
import com.avi12.intellijsvelte.gutter.GutterPlace
import com.avi12.intellijsvelte.gutter.GutterSpot
import com.avi12.intellijsvelte.gutter.HostGutterIcon
import com.avi12.intellijsvelte.gutter.gutterIconOf
import com.avi12.intellijsvelte.language.documents.coveredFileOf
import com.intellij.codeInsight.daemon.LineMarkerInfo
import com.intellij.codeInsight.daemon.LineMarkerProvider
import com.intellij.icons.AllIcons
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.markup.GutterIconRenderer
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiElement
import javax.swing.Icon

/**
 * The gutter icons of the app's providers, for files of any language. They are given in the slow pass, which the
 * platform runs in the background, each anchored on the leaf that holds its offset.
 */
class HostLineMarkerProvider :
  LineMarkerProvider,
  HostExtension {
  override fun getLineMarkerInfo(element: PsiElement): LineMarkerInfo<*>? = null

  override fun collectSlowLineMarkers(
    elements: MutableList<out PsiElement>,
    result: MutableCollection<in LineMarkerInfo<*>>
  ) {
    val first = elements.firstOrNull() ?: return
    val file = coveredFileOf(first) ?: return
    val document = first.containingFile.viewProvider.document ?: return
    val canWait = !ApplicationManager.getApplication().isDispatchThread
    val markers =
      first.project
        .service<LineMarkers>()
        .of(file, document, canWait)
    if (markers.isEmpty()) {
      return
    }
    val lastOffset = (document.textLength - 1).coerceAtLeast(0)
    for (element in elements.filter { it.firstChild == null }) {
      val range = element.textRange
      for (marker in markers) {
        val offset = marker.offset.coerceAtMost(lastOffset)
        val isInElement = offset >= range.startOffset && offset < range.endOffset
        if (isInElement) {
          result.add(infoOf(element, offset, marker))
        }
      }
    }
  }

  private fun infoOf(
    element: PsiElement,
    offset: Int,
    marker: LineMarker
  ): LineMarkerInfo<PsiElement> {
    val mark = marker.mark
    val icon = gutterIconOf(mark.icon) ?: AllIcons.Gutter.ImplementedMethod
    val project = element.project
    val targets = marker.targets
    val navigation =
      targets
        .takeIf { it.isNotEmpty() }
        ?.let { GutterNavigation(it) { event -> navigate(project, event, it) } }
    val path = element.containingFile.virtualFile?.path
    val document = element.containingFile.viewProvider.document
    val place =
      GutterPlace(project) {
        val line = document?.getLineNumber(offset.coerceAtMost(document.textLength)) ?: return@GutterPlace null
        path?.let { GutterSpot(it, line, offset) }
      }
    val renderer = HostGutterIcon(mark, icon, place, navigation)
    val name = mark.accessibleName ?: targets.joinToString { it.path.substringAfterLast('/') }
    return HostLineMarkerInfo(element, TextRange(offset, offset + 1), icon, renderer, name)
  }
}

/** A line marker drawn by the app's one gutter renderer, so its click, menu, popup and alignment are the app's. */
private class HostLineMarkerInfo(
  element: PsiElement,
  range: TextRange,
  icon: Icon,
  private val renderer: HostGutterIcon,
  name: String
) : LineMarkerInfo<PsiElement>(
    element,
    range,
    icon,
    renderer.tooltipText?.let { text -> { _: PsiElement -> text } },
    null,
    renderer.alignment,
    { name }
  ) {
  override fun createGutterRenderer(): GutterIconRenderer = lineMarkerRendererOf(this, renderer)
}
