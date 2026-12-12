package com.avi12.intellijsvelte.dev.exchange

import com.avi12.intellijsvelte.dev.compat.SwapFailure
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.intellij.notification.Notification
import com.intellij.notification.NotificationType
import com.intellij.notification.NotificationsManager
import com.intellij.openapi.application.ApplicationInfo

/**
 * Shows what `dev` has to say about an edit it could not get into this IDE (`host/failure.rs` words it).
 *
 * @return Whether the request was such a notice, which then asks for nothing to be applied.
 */
internal fun showNotice(request: JsonValue): Boolean = DevNotices.apply(request.member(DevField.NOTICE))

/** A failure as the IDE starts, when no `dev` request is there to answer. */
internal fun showStartFailure(failure: SwapFailure) {
  val build = ApplicationInfo.getInstance().build.asString()
  warn(
    "Hot swap did not happen",
    "${failure.reason.wireName} (${failure.detail}). IDE build $build. The IDE runs the plugin as it started. " +
      "To run the updated code: restart the IDE yourself when convenient (stop `dev`, quit the IDE, run `dev` again)."
  )
}

/** A failure replaces the one still on screen: one balloon for a failure, not one for each edit that meets it. */
private fun warn(
  title: String,
  text: String
) {
  NotificationsManager
    .getNotificationsManager()
    .getNotificationsOfType(Notification::class.java, null)
    .filter { it.groupId == HostSettings.notificationGroup && it.title == title }
    .forEach { it.expire() }
  Notification(HostSettings.notificationGroup, title, text, NotificationType.WARNING).notify(null)
}
