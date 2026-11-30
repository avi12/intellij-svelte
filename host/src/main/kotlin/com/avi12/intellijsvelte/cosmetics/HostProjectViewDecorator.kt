package com.avi12.intellijsvelte.cosmetics

import com.intellij.ide.projectView.PresentationData
import com.intellij.ide.projectView.ProjectViewNode
import com.intellij.ide.projectView.ProjectViewNodeDecorator
import com.intellij.ui.SimpleTextAttributes

/** The badge after the name of a file or folder whose name a `<name>.badges.ts` pattern matches. */
class HostProjectViewDecorator : ProjectViewNodeDecorator {
  override fun decorate(
    node: ProjectViewNode<*>,
    data: PresentationData
  ) {
    if (!CosmeticTables.isActive(node.project)) {
      return
    }
    val name = data.presentableText
    val badge = node.virtualFile?.let { CosmeticTables.projectBadges.firstMatch(it.name) }
    val isUndecorated = badge == null || name == null
    if (isUndecorated) {
      return
    }
    if (data.coloredText.isEmpty()) {
      data.addText(name, SimpleTextAttributes.REGULAR_ATTRIBUTES)
    }
    val attributes = badge.color?.let { SimpleTextAttributes(SimpleTextAttributes.STYLE_PLAIN, it) }
    data.addText(" ${badge.text}", attributes ?: SimpleTextAttributes.GRAYED_ATTRIBUTES)
  }
}
