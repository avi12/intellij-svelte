package com.avi12.intellijsvelte.hierarchy

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.ide.hierarchy.HierarchyBrowser
import com.intellij.ide.hierarchy.HierarchyNodeDescriptor
import com.intellij.ide.hierarchy.HierarchyProvider
import com.intellij.ide.hierarchy.HierarchyTreeStructure
import com.intellij.ide.hierarchy.TypeHierarchyBrowserBase
import com.intellij.ide.util.treeView.NodeDescriptor
import com.intellij.openapi.actionSystem.CommonDataKeys
import com.intellij.openapi.actionSystem.DataContext
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiElement
import javax.swing.JPanel
import javax.swing.JTree

/** The element at the caret of a file whose entrypoint has this hierarchy; null leaves the action to others. */
internal fun hierarchyTarget(
  dataContext: DataContext,
  kind: HierarchyKind
): PsiElement? {
  val file = CommonDataKeys.PSI_FILE.getData(dataContext) ?: return null
  hierarchyFor(file, kind) ?: return null
  val offset =
    CommonDataKeys.EDITOR
      .getData(dataContext)
      ?.caretModel
      ?.offset ?: return file
  return file.findElementAt(offset) ?: file
}

private class HostTypeBrowser(
  project: Project,
  element: PsiElement
) : TypeHierarchyBrowserBase(project, element),
  HostExtension {
  override fun isInterface(psiElement: PsiElement): Boolean = false

  override fun createTrees(trees: MutableMap<in String, in JTree>) {
    trees[getTypeHierarchyType()] = createTree(false)
    trees[getSupertypesHierarchyType()] = createTree(false)
    trees[getSubtypesHierarchyType()] = createTree(false)
  }

  override fun createLegendPanel(): JPanel? = null

  override fun getElementFromDescriptor(descriptor: HierarchyNodeDescriptor): PsiElement? = descriptor.psiElement

  override fun isApplicableElement(element: PsiElement): Boolean {
    val file = element.containingFile ?: return false
    return hierarchyFor(file, HierarchyKind.TYPE) != null
  }

  /** "Type hierarchy" is the supertypes view's opposite: everything below the item. */
  override fun createHierarchyTreeStructure(
    type: String,
    psiElement: PsiElement
  ): HierarchyTreeStructure? {
    val spec = psiElement.containingFile?.let { hierarchyFor(it, HierarchyKind.TYPE) } ?: return null
    val isUpward = type == getSupertypesHierarchyType()
    val step =
      if (isUpward) {
        HierarchyStep.SUPERTYPES
      } else {
        HierarchyStep.SUBTYPES
      }
    return HostHierarchyTree(HierarchyQueries(myProject, spec), step, myProject, psiElement)
  }

  override fun getComparator(): Comparator<NodeDescriptor<*>>? = null

  override fun canBeDeleted(psiElement: PsiElement): Boolean = false

  override fun getQualifiedName(psiElement: PsiElement): String = psiElement.text
}

/** Type Hierarchy of the files a hierarchy entrypoint with `type` covers. */
class HostTypeHierarchyProvider :
  HierarchyProvider,
  HostExtension {
  override fun getTarget(dataContext: DataContext): PsiElement? = hierarchyTarget(dataContext, HierarchyKind.TYPE)

  override fun createHierarchyBrowser(target: PsiElement): HierarchyBrowser = HostTypeBrowser(target.project, target)

  override fun browserActivated(hierarchyBrowser: HierarchyBrowser) {
    (hierarchyBrowser as? TypeHierarchyBrowserBase)?.changeView(TypeHierarchyBrowserBase.getTypeHierarchyType())
  }
}
