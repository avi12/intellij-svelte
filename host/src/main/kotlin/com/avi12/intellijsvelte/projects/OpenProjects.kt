package com.avi12.intellijsvelte.projects

import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectManager

/** The projects the IDE has open now. */
internal fun openProjects(): List<Project> = ProjectManager.getInstance().openProjects.filterNot { it.isDisposed }
