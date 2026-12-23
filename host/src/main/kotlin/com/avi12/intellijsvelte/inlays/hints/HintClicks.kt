package com.avi12.intellijsvelte.inlays.hints

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.inlays.OpenTarget
import com.avi12.intellijsvelte.secrets.hostPluginId
import com.intellij.codeInsight.hints.declarative.InlayActionHandler
import com.intellij.codeInsight.hints.declarative.InlayActionPayload
import com.intellij.codeInsight.hints.declarative.StringInlayActionPayload
import com.intellij.openapi.editor.event.EditorMouseEvent
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem

/** What a click on a hint or a picture of the app opens. */
internal object HintClicks {
  /** The id `inlays.ts` registers [HintClickHandler] under. */
  val handlerId: String
    get() = "$hostPluginId$HINTS_ID_SUFFIX.open"

  /** Opens [target] in [project]; a file that is gone opens nothing. Returns whether it opened. */
  fun open(
    project: Project,
    target: OpenTarget
  ): Boolean {
    val file = LocalFileSystem.getInstance().findFileByPath(target.path) ?: return false
    OpenFileDescriptor(project, file, target.line, 0).navigate(true)
    return true
  }
}

/** Opens the file a clicked hint names. */
class HintClickHandler :
  InlayActionHandler,
  HostExtension {
  override fun handleClick(
    e: EditorMouseEvent,
    payload: InlayActionPayload
  ) {
    val project = e.editor.project ?: return
    val text = (payload as? StringInlayActionPayload)?.text ?: return
    OpenTarget.ofPayload(text)?.let { HintClicks.open(project, it) }
  }
}
