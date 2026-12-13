package com.avi12.intellijsvelte.markers

import com.avi12.intellijsvelte.gutter.HostGutterIcon
import com.intellij.codeInsight.daemon.LineMarkerInfo
import com.intellij.openapi.actionSystem.ActionGroup
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiElement
import javax.swing.Icon

/** A line marker drawn by the app's one gutter renderer, so its click, menu, popup and alignment are the app's. */
internal class HostLineMarkerInfo(
  element: PsiElement,
  range: TextRange,
  icon: Icon,
  private val drawn: HostGutterIcon,
  name: String
) : LineMarkerInfo<PsiElement>(
    element,
    range,
    icon,
    drawn.tooltipText?.let { text -> { _: PsiElement -> text } },
    null,
    drawn.alignment,
    { name }
  ) {
  // The platform casts what this returns to its own renderer type when it puts the marker in the editor
  override fun createGutterRenderer(): LineMarkerGutterIconRenderer<PsiElement> = HostLineMarkerRenderer(this, drawn)
}

/**
 * The platform's line marker renderer, which the daemon requires of every line marker, answering as the app's
 * [drawn] renderer does. Two are equal when they draw the same mark, so an unchanged marker keeps its highlighter.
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
