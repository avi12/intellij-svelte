package com.avi12.intellijsvelte.cosmetics

import com.intellij.ide.projectView.PresentationData
import com.intellij.ide.projectView.ProjectViewNode
import com.intellij.ide.projectView.ProjectViewNodeDecorator

/** The badge after the name of a file or folder whose name a `<name>.badges.ts` pattern matches. */
class HostProjectViewDecorator : ProjectViewNodeDecorator {
  override fun decorate(
    node: ProjectViewNode<*>,
    data: PresentationData
  ) {
    if (!CosmeticTables.isActive(node.project)) {
      return
    }
    val badge = node.virtualFile?.let { CosmeticTables.projectBadges.firstMatch(it.name) } ?: return
    data.appendBadge(badge.text, badge.color)
  }
}
