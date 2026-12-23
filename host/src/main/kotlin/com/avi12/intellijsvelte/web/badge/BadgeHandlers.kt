package com.avi12.intellijsvelte.web.badge

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.web.BadgeMessage
import com.avi12.intellijsvelte.wire.web.windows.BadgeField
import com.intellij.openapi.application.EDT
import com.intellij.openapi.application.invokeLater
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.ui.AppIcon
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private fun show(
  project: Project,
  text: String?
) {
  if (!project.isDisposed) {
    // The one badge with text the platform offers
    AppIcon.getInstance().setErrorBadge(project, text)
  }
}

/** The message of navigator.setAppBadge. The session's end takes the badge away. */
internal fun IdeContext.badgeHandlers(): Map<String, IdeHandler> {
  state.once("badge") { project.service<SessionResources>().onEnd { invokeLater { show(project, null) } } }
  return mapOf(
    BadgeMessage.SET_APP_BADGE to { data ->
      val text = data.member(BadgeField.TEXT).stringOrNull()
      withContext(Dispatchers.EDT) { show(project, text) }
      JsonNull
    }
  )
}
