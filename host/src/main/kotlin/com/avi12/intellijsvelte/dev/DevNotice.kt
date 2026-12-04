package com.avi12.intellijsvelte.dev

import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.intellij.notification.Notification
import com.intellij.notification.NotificationType

/**
 * Shows what `dev` has to say about an edit it could not get into this IDE (`host/failure.rs` words it).
 *
 * @return Whether the request was such a notice, which then asks for nothing to be applied.
 */
internal fun showNotice(request: JsonValue): Boolean {
  val notice = request.member("notice")
  val title = notice.member("title").stringOrNull() ?: return false
  val text = notice.member("text").stringOrNull() ?: return false
  Notification(HostSettings.notificationGroup, title, text, NotificationType.WARNING).notify(null)
  return true
}
