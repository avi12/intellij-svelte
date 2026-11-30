package com.avi12.intellijsvelte.dev.register

import com.intellij.openapi.project.Project

/**
 * A startup activity of the host that a development run may start itself: the IDE starts one as a project opens, so
 * one registered while the project is open would otherwise wait for the next opening.
 */
internal interface StartsWithProject {
  fun startWith(project: Project)
}
