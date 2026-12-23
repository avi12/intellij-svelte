package com.avi12.intellijsvelte.notifications

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.ide.HostSender
import com.avi12.intellijsvelte.ide.HostSettings
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.notification.Notification
import com.intellij.notification.NotificationAction
import com.intellij.notification.NotificationType
import com.intellij.openapi.project.Project
import java.util.concurrent.ConcurrentHashMap

internal fun notificationHandlers(context: IdeContext): Map<String, IdeHandler> =
  context.state.keep { NotificationHandlers(context.project, context.send) }.handlers()

/** Balloons in the IDE's notification area, which report back the action pressed and that they closed. */
private class NotificationHandlers(
  private val project: Project,
  private val send: HostSender
) {
  private val shown = ConcurrentHashMap<Int, Notification>()

  fun handlers(): Map<String, IdeHandler> =
    mapOf(
      MessageType.NOTIFY to { data -> notify(data) },
      MessageType.CLOSE_NOTIFICATION to { data -> close(data) }
    )

  private fun notify(data: JsonValue): JsonValue {
    val notificationId = data.requireInt(Field.NOTIFICATION_ID)
    val type = TYPES[data.member(Field.TYPE).stringOrNull()] ?: NotificationType.INFORMATION
    val isSticky = data.member(Field.IS_STICKY).booleanOrNull() ?: false
    val notification =
      Notification(
        HostSettings.notificationGroup.takeUnless { isSticky } ?: HostSettings.stickyNotificationGroup,
        data.requireString(Field.TITLE),
        data.requireString(Field.CONTENT),
        type
      )
    IconResolver.fromWire(data.member(Field.ICON))?.let(notification::setIcon)
    data.member(Field.ACTIONS).stringsOrEmpty().forEachIndexed { index, text ->
      val action = NotificationAction.createSimpleExpiring(text) { report(notificationId, KIND_ACTION, index) }
      notification.addAction(action)
    }
    notification.whenExpired {
      val hasBeenShown = shown.remove(notificationId) != null
      if (hasBeenShown) {
        report(notificationId, KIND_CLOSE, NO_ACTION)
      }
    }
    shown[notificationId] = notification
    notification.notify(project)
    return JsonNull
  }

  private fun close(data: JsonValue): JsonValue {
    shown[data.requireInt(Field.NOTIFICATION_ID)]?.expire()
    return JsonNull
  }

  private fun report(
    notificationId: Int,
    kind: String,
    actionIndex: Int
  ) {
    val event =
      jsonObject(
        Field.NOTIFICATION_ID to notificationId.toJson(),
        Field.KIND to kind.toJson(),
        Field.ACTION_INDEX to actionIndex.toJson()
      )
    send(MessageType.NOTIFICATION_EVENT, event)
  }

  private companion object {
    const val KIND_ACTION = "action"
    const val KIND_CLOSE = "close"
    const val NO_ACTION = -1
    val TYPES =
      mapOf(
        "information" to NotificationType.INFORMATION,
        "warning" to NotificationType.WARNING,
        "error" to NotificationType.ERROR
      )
  }
}
