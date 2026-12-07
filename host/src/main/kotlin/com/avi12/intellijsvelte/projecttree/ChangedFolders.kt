package com.avi12.intellijsvelte.projecttree

import com.intellij.openapi.vfs.VirtualFile
import com.intellij.openapi.vfs.newvfs.events.VFileContentChangeEvent
import com.intellij.openapi.vfs.newvfs.events.VFileEvent
import com.intellij.openapi.vfs.newvfs.events.VFileMoveEvent
import com.intellij.openapi.vfs.newvfs.events.VFilePropertyChangeEvent

/** The folders whose list of files the events change: a created, deleted, copied, moved or renamed file. */
internal fun changedFolders(events: List<VFileEvent>): Set<String> =
  events.flatMapTo(mutableSetOf()) { event ->
    val paths =
      when {
        event is VFileContentChangeEvent -> emptyList()
        event is VFileMoveEvent -> listOf(event.oldPath, event.newPath)
        event is VFilePropertyChangeEvent && event.propertyName != VirtualFile.PROP_NAME -> emptyList()
        else -> listOf(event.path)
      }
    paths.map { it.substringBeforeLast('/') }
  }
