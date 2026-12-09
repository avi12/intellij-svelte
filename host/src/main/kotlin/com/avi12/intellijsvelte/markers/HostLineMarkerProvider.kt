package com.avi12.intellijsvelte.markers

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.language.documents.coveredFileOf
import com.intellij.codeInsight.daemon.GutterIconNavigationHandler
import com.intellij.codeInsight.daemon.LineMarkerInfo
import com.intellij.codeInsight.daemon.LineMarkerProvider
import com.intellij.icons.AllIcons
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.markup.GutterIconRenderer
import com.intellij.openapi.project.DumbAware
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiElement

/**
 * The gutter icons of the app's providers, for files of any language. They are given in the slow pass, which the
 * platform runs in the background, each anchored on the leaf that holds its offset.
 */
class HostLineMarkerProvider :
  LineMarkerProvider,
  DumbAware {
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
    val tooltip = marker.tooltip
    val navigation =
      marker.targets
        .takeIf { it.isNotEmpty() }
        ?.let { targets ->
          GutterIconNavigationHandler<PsiElement> { event, at ->
            navigate(at.project, event, targets)
          }
        }
    return LineMarkerInfo(
      element,
      TextRange(offset, offset + 1),
      IconResolver.fromWire(marker.icon) ?: AllIcons.Gutter.ImplementedMethod,
      tooltip?.let { text -> { _: PsiElement -> text } },
      navigation,
      GutterIconRenderer.Alignment.LEFT
    ) { tooltip ?: marker.targets.joinToString { it.path.substringAfterLast('/') } }
  }
}
