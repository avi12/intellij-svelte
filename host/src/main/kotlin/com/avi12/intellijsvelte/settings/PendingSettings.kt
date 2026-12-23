package com.avi12.intellijsvelte.settings

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import java.util.concurrent.atomic.AtomicBoolean

/**
 * What a Settings dialog's Apply button knows about the page one project's app shows: whether it holds changes (the
 * app says so with `settingsModified`), so Apply and OK reach that app as `settingsApply`. An app shows one page at a
 * time, but two projects can each have a Settings dialog open, so each keeps its own.
 */
@Service(Service.Level.PROJECT)
internal class PendingSettings(
  private val project: Project
) {
  private val modified = AtomicBoolean(false)

  val isModified: Boolean get() = modified.get()

  fun report(isModified: Boolean) = modified.set(isModified)

  /** Tells the app to save what the page holds, once; the page is clean afterwards. */
  fun apply() {
    val hadChanges = modified.getAndSet(false)
    if (hadChanges) {
      project.service<HostService>().send(MessageType.SETTINGS_APPLY, jsonObject())
    }
  }

  fun clear() = modified.set(false)
}

internal fun settingsHandlers(context: IdeContext): Map<String, IdeHandler> =
  mapOf(
    MessageType.SETTINGS_MODIFIED to { data ->
      val isModified = data.member(Field.IS_MODIFIED).booleanOrNull() ?: false
      context.project.service<PendingSettings>().report(isModified)
      JsonNull
    }
  )
