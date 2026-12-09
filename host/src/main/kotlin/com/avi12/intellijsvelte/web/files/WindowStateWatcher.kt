package com.avi12.intellijsvelte.web.files

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.FilesMessage
import com.avi12.intellijsvelte.wire.web.data.FilesField
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationActivationListener
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.EDT
import com.intellij.openapi.components.service
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.wm.IdeFrame
import com.intellij.openapi.wm.WindowManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.awt.Frame
import java.awt.event.WindowStateListener

/** Tells the app whether the IDE is focused and the project's window shown, from the app's first question on. */
internal class WindowStateWatcher(
  private val context: IdeContext
) {
  private var watching: Disposable? = null

  /** Starts watching if the session does not yet, and answers the state now. */
  suspend fun start(): JsonValue =
    withContext(Dispatchers.EDT) {
      val isFirst = watching == null
      if (isFirst) {
        watch()
      }
      state(ApplicationManager.getApplication().isActive)
    }

  private fun watch() {
    val lifetime = Disposer.newDisposable(context.parent, "intellij-svelte window state")
    watching = lifetime
    context.project.service<SessionResources>().onEnd {
      watching = null
      Disposer.dispose(lifetime)
    }
    ApplicationManager.getApplication().messageBus.connect(lifetime).subscribe(
      ApplicationActivationListener.TOPIC,
      object : ApplicationActivationListener {
        override fun applicationActivated(ideFrame: IdeFrame) = report(isFocused = true)

        override fun applicationDeactivated(ideFrame: IdeFrame) = report(isFocused = false)
      }
    )
    val frame = WindowManager.getInstance().getFrame(context.project) ?: return
    val listener = WindowStateListener { report(ApplicationManager.getApplication().isActive) }
    frame.addWindowStateListener(listener)
    Disposer.register(lifetime) { frame.removeWindowStateListener(listener) }
  }

  private fun report(isFocused: Boolean) = context.send(FilesMessage.WINDOW_STATE_CHANGED, state(isFocused))

  private fun state(isFocused: Boolean): JsonValue {
    val extendedState = WindowManager.getInstance().getFrame(context.project)?.extendedState ?: Frame.NORMAL
    val isMinimized = extendedState and Frame.ICONIFIED != 0
    return jsonObject(
      FilesField.IS_FOCUSED to isFocused.toJson(),
      Field.IS_VISIBLE to (!isMinimized).toJson()
    )
  }
}
