package com.avi12.intellijsvelte.gate

import com.intellij.ide.trustedProjects.TrustedProjectsListener
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.project.Project

/** Calls [action] when the user trusts [watched], until [parent] is disposed. */
internal fun onTrustOf(
  watched: Project,
  parent: Disposable,
  action: () -> Unit
) {
  val listener =
    object : TrustedProjectsListener {
      override fun onProjectTrusted(project: Project) {
        val isWatched = project == watched
        if (isWatched) {
          action()
        }
      }
    }
  ApplicationManager
    .getApplication()
    .messageBus
    .connect(parent)
    .subscribe(TrustedProjectsListener.TOPIC, listener)
}
