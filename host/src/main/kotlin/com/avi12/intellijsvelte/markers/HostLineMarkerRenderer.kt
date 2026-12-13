package com.avi12.intellijsvelte.markers

import com.avi12.intellijsvelte.gutter.HostGutterIcon
import com.intellij.codeInsight.daemon.LineMarkerInfo
import com.intellij.openapi.actionSystem.ActionGroup
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.editor.markup.GutterIconRenderer
import com.intellij.psi.PsiElement
import javax.swing.Icon

/**
 * The renderer a line marker hands the platform, which casts it to its own line marker renderer type when it puts the
 * marker in the editor: never the app's [drawn] renderer itself.
 */
internal fun lineMarkerRendererOf(
  info: LineMarkerInfo<PsiElement>,
  drawn: HostGutterIcon
): GutterIconRenderer = HostLineMarkerRenderer(info, drawn)

/**
 * The platform's line marker renderer answering as the app's [drawn] renderer does. Two are equal when they draw the
 * same mark, so an unchanged marker keeps its highlighter.
 */
internal class HostLineMarkerRenderer(
  info: LineMarkerInfo<PsiElement>,
  private val drawn: HostGutterIcon
) : LineMarkerInfo.LineMarkerGutterIconRenderer<PsiElement>(info) {
  override fun getIcon(): Icon = drawn.icon

  override fun getTooltipText(): String? = drawn.tooltipText

  override fun getAccessibleName(): String = drawn.accessibleName

  override fun getAlignment(): Alignment = drawn.alignment

  override fun isNavigateAction(): Boolean = drawn.isNavigateAction

  override fun getClickAction(): AnAction? = drawn.clickAction

  override fun getPopupMenuActions(): ActionGroup? = drawn.popupMenuActions

  override fun equals(other: Any?): Boolean = other is HostLineMarkerRenderer && other.drawn == drawn

  override fun hashCode(): Int = drawn.hashCode()
}
