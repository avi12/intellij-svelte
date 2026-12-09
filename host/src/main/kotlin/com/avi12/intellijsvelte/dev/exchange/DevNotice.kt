package com.avi12.intellijsvelte.dev.exchange

import com.avi12.intellijsvelte.dev.compat.SwapFailure
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.intellij.notification.Notification
import com.intellij.notification.NotificationType
import com.intellij.openapi.application.ApplicationInfo

/**
 * Shows what `dev` has to say about an edit it could not get into this IDE (`host/failure.rs` words it).
 *
 * @return Whether the request was such a notice, which then asks for nothing to be applied.
 */
internal fun showNotice(request: JsonValue): Boolean {
  val notice = request.member(DevField.NOTICE)
  val title = notice.member(DevField.TITLE).stringOrNull() ?: return false
  val text = notice.member(DevField.TEXT).stringOrNull() ?: return false
  warn(title, text)
  return true
}

/** A failure as the IDE starts, when no `dev` request is there to answer. */
internal fun showStartFailure(failure: SwapFailure) {
  val build = ApplicationInfo.getInstance().build.asString()
  warn(
    "Hot swap did not happen",
    "${failure.reason.wireName} (${failure.detail}). IDE build $build. The IDE runs the plugin as it started. " +
      "To run the updated code: restart the IDE yourself when convenient (stop `dev`, quit the IDE, run `dev` again)."
  )
}

private fun warn(
  title: String,
  text: String
) = Notification(HostSettings.notificationGroup, title, text, NotificationType.WARNING).notify(null)
