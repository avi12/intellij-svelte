package com.avi12.intellijsvelte.dev.exchange

import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.intellij.notification.Notification
import com.intellij.notification.NotificationType
import java.util.concurrent.ConcurrentHashMap

/**
 * The balloons `dev` raised, one per key (`host/failure/cause.rs` names them): a later notice with a key replaces the
 * one on screen, and a clear takes it away, so a build error that is fixed or a held class that is moot leaves no balloon.
 */
internal object DevNotices {
  private const val KEY = "key"
  private const val IS_CLEAR = "isClear"

  private val shown = ConcurrentHashMap<String, Notification>()

  /** @return Whether [notice] was a notice at all. */
  fun apply(notice: JsonValue): Boolean {
    val key = notice.member(KEY).stringOrNull() ?: return false
    val isNoticeMemberIS = notice.member(IS_CLEAR).booleanOrNull() == true
    if (isNoticeMemberIS) {
      clear(key)
      return true
    }
    val title = notice.member(DevField.TITLE).stringOrNull().orEmpty()
    val text = notice.member(DevField.TEXT).stringOrNull().orEmpty()
    clear(key)
    // The platform rejects (and reports as an IDE error) a balloon with neither title nor content
    val isTitleText = title.isBlank() && text.isBlank()
    if (isTitleText) {
      return true
    }
    val balloon = Notification(HostSettings.notificationGroup, title, text, NotificationType.WARNING)
    shown[key] = balloon
    balloon.notify(null)
    return true
  }

  private fun clear(key: String) {
    shown.remove(key)?.expire()
  }
}
