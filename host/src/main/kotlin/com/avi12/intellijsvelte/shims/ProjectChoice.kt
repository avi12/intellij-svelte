package com.avi12.intellijsvelte.shims

import com.avi12.intellijsvelte.projects.projectOfCall
import com.intellij.openapi.module.Module
import com.intellij.openapi.project.Project

/** Says which project a call is about when no argument of it is the project: not sent to the app, only read here. */
internal class OfProject(
  val project: Project
)

/**
 * Which project's app answers an extension call, since an application-level extension has no project of its own and
 * each project runs its own app: the one [projectOfCall] finds for what the arguments say. Null when none is open, or
 * several are and nothing tells them apart.
 */
internal object ProjectChoice {
  fun of(arguments: List<Any?>): Project? = projectOfCall(subjectsOf(arguments))

  /** What [arguments] say about the project, in the order to ask: the project a call is marked with goes first. */
  fun subjectsOf(arguments: List<Any?>): List<Any?> {
    val (marks, given) = arguments.partition { it is OfProject }
    return (marks + given).map(::subjectOf)
  }

  // The first of several files or elements speaks for them all: a call is about one project
  private fun subjectOf(argument: Any?): Any? =
    when (argument) {
      is OfProject -> argument.project
      is ByHandle -> argument.value
      is Module -> argument.project
      is List<*> -> argument.firstOrNull()
      is Array<*> -> argument.firstOrNull()
      else -> argument
    }
}
