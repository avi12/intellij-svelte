package com.avi12.intellijsvelte.hierarchy

import com.intellij.ide.hierarchy.HierarchyNodeDescriptor
import com.intellij.ide.hierarchy.HierarchyTreeStructure
import com.intellij.ide.util.treeView.NodeDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.roots.ui.util.CompositeAppearance
import com.intellij.psi.PsiElement
import com.intellij.ui.SimpleTextAttributes

/** A node of the tree: an item of the app, or the root before the app has named it. */
internal class HierarchyNode(
  project: Project,
  parent: NodeDescriptor<*>?,
  element: PsiElement,
  var entry: HierarchyEntry?,
  isBase: Boolean
) : HierarchyNodeDescriptor(project, parent, element, isBase) {
  override fun update(): Boolean {
    val isChanged = super.update()
    val label = entry?.name ?: psiElement?.text?.substringBefore('\n') ?: return invalidate()
    val previous = myHighlightedText
    myHighlightedText = CompositeAppearance()
    myHighlightedText.ending.addText(label)
    entry?.detail?.let { myHighlightedText.ending.addText("  $it", SimpleTextAttributes.GRAYED_ATTRIBUTES) }
    myName = label
    return isChanged || previous != myHighlightedText
  }

  private fun invalidate(): Boolean {
    myName = "<invalid>"
    return true
  }
}

/** One direction of a hierarchy; the platform builds each node's children on a background thread as it opens. */
internal class HostHierarchyTree(
  private val queries: HierarchyQueries,
  private val step: HierarchyStep,
  project: Project,
  element: PsiElement
) : HierarchyTreeStructure(project, HierarchyNode(project, null, element, null, true)) {
  override fun buildChildren(descriptor: HierarchyNodeDescriptor): Array<Any> {
    val node = descriptor as? HierarchyNode ?: return emptyArray()
    val entry =
      node.entry ?: node.psiElement?.let(queries::prepare)?.also { node.entry = it } ?: return emptyArray()
    val found = queries.neighbors(entry, step)
    val project = myProject
    return found
      .mapNotNull { item ->
        elementOf(project, item)?.let { HierarchyNode(project, node, it, item, false) }
      }.toTypedArray()
  }
}
