package com.avi12.intellijsvelte.shims

import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectManager

/** Says which project a call is about when no argument of it is the project: not sent to the app, only read here. */
internal class OfProject(
  val project: Project
)

/**
 * Which project's app answers an extension call: the project the call is about, else the first open one, since an
 * application-level extension has no project of its own and each project runs its own app.
 */
internal object ProjectChoice {
  fun of(arguments: List<Any?>): Project? =
    arguments.filterIsInstance<OfProject>().map { it.project }.firstOrNull { !it.isDisposed }
      ?: arguments.filterIsInstance<Project>().firstOrNull { !it.isDisposed }
      ?: ProjectManager.getInstance().openProjects.firstOrNull { !it.isDisposed }
}
