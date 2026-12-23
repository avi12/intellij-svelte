package com.avi12.intellijsvelte.hierarchy

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.ide.hierarchy.CallHierarchyBrowserBase
import com.intellij.ide.hierarchy.HierarchyBrowser
import com.intellij.ide.hierarchy.HierarchyNodeDescriptor
import com.intellij.ide.hierarchy.HierarchyProvider
import com.intellij.ide.hierarchy.HierarchyTreeStructure
import com.intellij.ide.util.treeView.NodeDescriptor
import com.intellij.openapi.actionSystem.DataContext
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiElement
import javax.swing.JTree

private class HostCallBrowser(
  project: Project,
  element: PsiElement
) : CallHierarchyBrowserBase(project, element),
  HostExtension {
  override fun createTrees(trees: MutableMap<in String, in JTree>) {
    trees[getCallerType()] = createTree(false)
    trees[getCalleeType()] = createTree(false)
  }

  override fun getElementFromDescriptor(descriptor: HierarchyNodeDescriptor): PsiElement? = descriptor.psiElement

  override fun isApplicableElement(element: PsiElement): Boolean {
    val file = element.containingFile ?: return false
    return hierarchyFor(file, HierarchyKind.CALL) != null
  }

  override fun createHierarchyTreeStructure(
    type: String,
    psiElement: PsiElement
  ): HierarchyTreeStructure? {
    val spec = psiElement.containingFile?.let { hierarchyFor(it, HierarchyKind.CALL) } ?: return null
    val isCaller = type == getCallerType()
    val step =
      if (isCaller) {
        HierarchyStep.INCOMING
      } else {
        HierarchyStep.OUTGOING
      }
    return HostHierarchyTree(HierarchyQueries(myProject, spec), step, myProject, psiElement)
  }

  override fun getComparator(): Comparator<NodeDescriptor<*>>? = null
}

/** Call Hierarchy of the files a hierarchy entrypoint with `call` covers. */
class HostCallHierarchyProvider :
  HierarchyProvider,
  HostExtension {
  override fun getTarget(dataContext: DataContext): PsiElement? = hierarchyTarget(dataContext, HierarchyKind.CALL)

  override fun createHierarchyBrowser(target: PsiElement): HierarchyBrowser = HostCallBrowser(target.project, target)

  override fun browserActivated(hierarchyBrowser: HierarchyBrowser) {
    (hierarchyBrowser as? CallHierarchyBrowserBase)?.changeView(CallHierarchyBrowserBase.getCallerType())
  }
}
