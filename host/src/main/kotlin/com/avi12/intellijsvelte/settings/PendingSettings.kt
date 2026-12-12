package com.avi12.intellijsvelte.settings

import com.avi12.intellijsvelte.ide.HostSender
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

/**
 * What the Settings dialog's Apply button knows about the page the app shows: whether it holds changes (the app says
 * so with `settingsModified`) and the way back to that app, so Apply and OK reach it as `settingsApply`. Only one
 * page is shown at a time, so one state serves them all.
 */
@Service(Service.Level.APP)
internal class PendingSettings {
  private val modified = AtomicBoolean(false)
  private val sender = AtomicReference<HostSender?>(null)

  val isModified: Boolean get() = modified.get()

  fun report(
    isModified: Boolean,
    reportedBy: HostSender
  ) {
    modified.set(isModified)
    sender.set(reportedBy)
  }

  /** Tells the app to save what the page holds; the page is clean afterwards. */
  fun apply() {
    val toApp = sender.get() ?: return
    modified.set(false)
    toApp(MessageType.SETTINGS_APPLY, jsonObject())
  }

  fun clear() = modified.set(false)
}

internal fun settingsHandlers(context: IdeContext): Map<String, IdeHandler> =
  mapOf(
    MessageType.SETTINGS_MODIFIED to { data ->
      val isModified = data.member(Field.IS_MODIFIED).booleanOrNull() ?: false
      service<PendingSettings>().report(isModified, context.send)
      JsonNull
    }
  )
