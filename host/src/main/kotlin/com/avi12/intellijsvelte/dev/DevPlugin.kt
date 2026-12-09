package com.avi12.intellijsvelte.dev

import com.avi12.intellijsvelte.dev.contributions.Contribution
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectManager

/** The class loader of this plugin, which also sees the platform and every plugin it depends on. */
internal val pluginLoader: ClassLoader get() = Contribution::class.java.classLoader

/** The projects the IDE has open now. */
internal fun openProjects(): List<Project> = ProjectManager.getInstance().openProjects.filterNot { it.isDisposed }
