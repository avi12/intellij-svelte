package com.avi12.intellijsvelte.dev

import com.intellij.codeInsight.daemon.DaemonCodeAnalyzer
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.project.ProjectManager

/**
 * Runs the daemon again in every open project: it keeps what the old code of a line marker provider, annotator or
 * inlay provider gave until a file changes, so swapped classes would show nothing new until the next edit.
 */
internal fun rerunDaemons() {
  ApplicationManager.getApplication().invokeLater {
    ProjectManager
      .getInstance()
      .openProjects
      .filterNot { it.isDisposed }
      .forEach { DaemonCodeAnalyzer.getInstance(it).restart("plugin classes were swapped in") }
  }
}
