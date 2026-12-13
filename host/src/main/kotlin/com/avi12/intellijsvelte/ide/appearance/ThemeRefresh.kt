package com.avi12.intellijsvelte.ide.appearance

import com.avi12.intellijsvelte.language.documents.askProvidersAgain
import com.avi12.intellijsvelte.language.images.ImageIcons
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectManager

/**
 * What a change of the IDE's look redraws: every picture the host kept is dropped, and each open project has all it
 * shows (inline pictures, gutter, completion and hover previews) asked for again, so a picture stamped with the old
 * text colour is made anew with the new one. One place for every kind of preview.
 */
internal fun refreshPreviewsForTheme(
  projects: List<Project> = ProjectManager.getInstance().openProjects.toList(),
  forgetDrawings: () -> Unit = ImageIcons::forget,
  askAgain: (Project) -> Unit = { askProvidersAgain(it) }
) {
  forgetDrawings()
  projects.filterNot(Project::isDisposed).forEach(askAgain)
}
