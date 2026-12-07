package com.avi12.intellijsvelte.customeditor

import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.openapi.vfs.newvfs.BulkFileListener
import com.intellij.openapi.vfs.newvfs.events.VFileEvent

/** Tells the app which file a tab's surface shows, and again after the file (or a folder above it) is renamed. */
internal class TabFileReporter(
  private val host: HostService,
  private val surface: String,
  private val file: VirtualFile
) : BulkFileListener {
  private var toldPath = ""

  override fun after(events: List<VFileEvent>) = tell()

  fun tell() {
    val path = file.path
    val isTold = path == toldPath
    if (isTold) {
      return
    }
    toldPath = path
    val tab = jsonObject(Field.SURFACE to surface.toJson(), Field.PATH to path.toJson())
    host.send(MessageType.CUSTOM_EDITOR_FILE, tab)
  }
}
