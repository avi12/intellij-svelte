package com.avi12.intellijsvelte.projecttree

import com.avi12.intellijsvelte.cosmetics.CosmeticTables
import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.cosmetics.appendBadge
import com.intellij.ide.projectView.PresentationData
import com.intellij.ide.projectView.ProjectViewNode
import com.intellij.ide.projectView.ViewSettings
import com.intellij.ide.projectView.impl.nodes.PsiDirectoryNode
import com.intellij.ide.projectView.impl.nodes.PsiFileNode
import com.intellij.ide.util.treeView.AbstractTreeNode
import com.intellij.openapi.components.service
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiManager

/** Where a node of the app's own stands: the file or folder it is under, and the labels down to it. */
internal data class TreeItemKey(
  val anchor: String,
  val labels: List<String>
)

private fun fileAt(path: String): VirtualFile? = LocalFileSystem.getInstance().findFileByPath(path)

/** The tree nodes of [items] under [parent]; a path that names nothing is left out. Needs read access. */
internal fun nodesOf(
  project: Project,
  settings: ViewSettings,
  parent: TreeItemKey,
  items: List<TreeItem>
): List<AbstractTreeNode<*>> =
  items.mapNotNull { item ->
    val label = item.label
    val isGroup = label != null
    if (isGroup) {
      return@mapNotNull HostTreeItemNode(project, parent.copy(labels = parent.labels + label), settings)
    }
    val file = item.path?.let(::fileAt) ?: return@mapNotNull null
    val psi = PsiManager.getInstance(project)
    if (file.isDirectory) {
      psi.findDirectory(file)?.let { PsiDirectoryNode(project, it, settings) }
    } else {
      psi.findFile(file)?.let { PsiFileNode(project, it, settings) }
    }
  }

/**
 * A node of the app's own. It reads what it shows from the cache each time, so an updated answer changes it while it
 * stays open.
 */
internal class HostTreeItemNode(
  project: Project,
  private val key: TreeItemKey,
  settings: ViewSettings
) : ProjectViewNode<TreeItemKey>(project, key, settings) {
  override fun getChildren(): Collection<AbstractTreeNode<*>> =
    nodesOf(myProject, settings, key, item()?.children.orEmpty())

  override fun update(presentation: PresentationData) {
    val item = item()
    presentation.presentableText = key.labels.last()
    item?.badge?.let { presentation.appendBadge(it.text, it.color?.let(CosmeticTables::themedColor)) }
    item?.icon?.let(IconResolver::fromWire)?.let { presentation.setIcon(it) }
    item?.tooltip?.let { presentation.tooltip = it }
  }

  /** So that selecting the open file finds it inside a group. */
  override fun contains(file: VirtualFile): Boolean =
    item()
      ?.paths()
      .orEmpty()
      .any { file.path == it || file.path.startsWith("$it/") }

  override fun canNavigate(): Boolean = target() != null

  override fun canNavigateToSource(): Boolean = canNavigate()

  override fun navigate(requestFocus: Boolean) {
    target()?.let { OpenFileDescriptor(myProject, it).navigate(requestFocus) }
  }

  private fun target(): VirtualFile? = item()?.path?.let(::fileAt)?.takeUnless { it.isDirectory }

  private fun item(): TreeItem? {
    val anchor = fileAt(key.anchor) ?: return null
    val decorations = myProject.service<TreeDecorations>()
    return decorations.of(anchor).items.at(key.labels)
  }
}
