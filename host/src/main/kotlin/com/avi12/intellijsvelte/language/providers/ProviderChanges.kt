package com.avi12.intellijsvelte.language.providers

import com.avi12.intellijsvelte.inlays.InlayController
import com.avi12.intellijsvelte.insight.forgetCodeVision
import com.avi12.intellijsvelte.language.documents.foldAgain
import com.avi12.intellijsvelte.process.onUiThread
import com.intellij.codeInsight.daemon.DaemonCodeAnalyzer
import com.intellij.openapi.Disposable
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import com.intellij.ui.EditorNotifications
import java.util.concurrent.CopyOnWriteArrayList

/**
 * Shows again what the providers answered, when an answer may now differ: the app asked for it, an edited app
 * started again, a development run read the providers anew, or the project got something it lacked, such as its index.
 */
@Service(Service.Level.PROJECT)
internal class ProviderChanges(
  private val project: Project
) {
  private val listeners = CopyOnWriteArrayList<() -> Unit>()

  /** Runs [listener] on the UI thread at every change, until [parent] is disposed. */
  fun listen(
    parent: Disposable,
    listener: () -> Unit
  ) {
    listeners += listener
    Disposer.register(parent) { listeners -= listener }
  }

  /** Any thread. */
  fun changed() {
    onUiThread(project) {
      project.service<InlayController>().refreshAll()
      forgetCodeVision(project)
      foldAgain(project)
      EditorNotifications.getInstance(project).updateAllNotifications()
      DaemonCodeAnalyzer.getInstance(project).restart("the app's providers may answer differently")
      listeners.forEach { it() }
    }
  }
}
