package com.avi12.intellijsvelte.projecttree

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.ide.projectView.ProjectViewNode
import com.intellij.ide.projectView.TreeStructureProvider
import com.intellij.ide.projectView.ViewSettings
import com.intellij.ide.projectView.impl.nodes.PsiDirectoryNode
import com.intellij.ide.projectView.impl.nodes.PsiFileNode
import com.intellij.ide.util.treeView.AbstractTreeNode
import com.intellij.openapi.components.service

/**
 * The project view as the `<name>.tree.ts` providers shape it: what is `isHidden` left out, and their `children`
 * put under a file or folder, the ones beside a group moved into it.
 */
class HostTreeFilter :
  TreeStructureProvider,
  HostExtension {
  override fun modify(
    parent: AbstractTreeNode<*>,
    children: Collection<AbstractTreeNode<*>>,
    settings: ViewSettings?
  ): Collection<AbstractTreeNode<*>> {
    val project = parent.project ?: return children
    val decorations = project.service<TreeDecorations>()
    // Only the platform's own nodes of files, so one folder shown by two kinds of node gets its nodes once
    val anchor = (parent as? PsiDirectoryNode)?.virtualFile ?: (parent as? PsiFileNode)?.virtualFile
    val items = anchor?.let { decorations.of(it).items }.orEmpty()
    val moved = movedPaths(items)
    val kept =
      children.filterNot { child ->
        val file = (child as? ProjectViewNode<*>)?.virtualFile
        file != null && (file.path in moved || decorations.of(file).isHidden)
      }
    val hasNothingToAdd = anchor == null || items.isEmpty()
    if (hasNothingToAdd) {
      return kept.takeIf { it.size < children.size } ?: children
    }
    val shown = settings ?: ViewSettings.DEFAULT
    return kept + nodesOf(project, shown, TreeItemKey(anchor.path, emptyList()), items)
  }
}
