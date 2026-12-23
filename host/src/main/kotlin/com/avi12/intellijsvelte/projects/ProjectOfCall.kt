package com.avi12.intellijsvelte.projects

import com.intellij.ide.DataManager
import com.intellij.ide.impl.ProjectUtil
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.CommonDataKeys
import com.intellij.openapi.actionSystem.DataContext
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectLocator
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.openapi.wm.IdeFocusManager
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiInvalidElementAccessException
import java.awt.Component

/**
 * The project a call is about, in the order [ProjectOrder] says; null when none is open, or several are and nothing
 * tells them apart. Every extension that is given no project asks here. It works on any thread and keeps nothing
 * between calls; finding the projects of a file takes a short read action.
 *
 * @param about What the call names or carries, in its own order: a project, an editor, a file, a document, a PSI
 *   element, a component, an action's event or data. Anything else, null included, is passed over.
 */
internal fun projectOfCall(about: List<Any?> = emptyList()): Project? =
  ProjectOrder(isUsable = { !it.isDisposed }, findLastWorkedIn = ::projectLastWorkedIn, findOpen = ::openProjects)
    .choose(
      named = about.asSequence().filterIsInstance<Project>(),
      owners = about.asSequence().map(::ownersOf)
    )

// The welcome screen's frame shows the IDE's default project, which is what the user works in only while none is open
private fun projectLastWorkedIn(): Project? {
  val shown = IdeFocusManager.getGlobalInstance().lastFocusedFrame?.project ?: return null
  val isStandIn = shown.isDefault && openProjects().isNotEmpty()
  return shown.takeUnless { isStandIn }
}

private fun ownersOf(subject: Any?): List<Project> =
  when (subject) {
    is Editor -> listOfNotNull(subject.project)
    is VirtualFile -> holdersOfFile(subject)
    is Document -> holdersOfDocument(subject)
    is PsiElement -> listOfNotNull(projectOfElement(subject))
    is AnActionEvent -> listOfNotNull(subject.project)
    is DataContext -> listOfNotNull(CommonDataKeys.PROJECT.getData(subject))
    is Component -> listOfNotNull(projectOfComponent(subject))
    else -> emptyList()
  }

private fun holdersOfDocument(document: Document): List<Project> {
  val file = FileDocumentManager.getInstance().getFile(document)
  return file?.let(::holdersOfFile).orEmpty()
}

// The only open project answers whether or not it holds the file, so that needs no read lock
private fun holdersOfFile(file: VirtualFile): List<Project> {
  openProjects().singleOrNull()?.let { return listOf(it) }
  val locator = ProjectLocator.getInstance()
  return locator.getProjectsForFile(file).toList()
}

// An element whose file is gone has no project to ask
private fun projectOfElement(element: PsiElement): Project? =
  try {
    element.project
  } catch (_: PsiInvalidElementAccessException) {
    null
  }

// One window can hold several projects, and only the component's data says which of them it shows. That is read on the
// UI thread alone; on another thread the window's project has to do
private fun projectOfComponent(component: Component): Project? {
  val isUiThread = ApplicationManager.getApplication().isDispatchThread
  if (!isUiThread) {
    return ProjectUtil.getProjectForComponent(component)
  }

  val context = DataManager.getInstance().getDataContext(component)
  return CommonDataKeys.PROJECT.getData(context) ?: ProjectUtil.getProjectForComponent(component)
}
