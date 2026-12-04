package com.avi12.intellijsvelte.web.tabs

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.wire.web.TabsMessage
import com.intellij.openapi.Disposable
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.fileEditor.FileEditorManager
import com.intellij.openapi.fileEditor.FileEditorManagerEvent
import com.intellij.openapi.fileEditor.FileEditorManagerListener
import com.intellij.openapi.project.Project
import com.intellij.openapi.project.ProjectCloseListener
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.openapi.vfs.VirtualFileManager
import com.intellij.openapi.vfs.newvfs.BulkFileListener
import com.intellij.openapi.vfs.newvfs.events.VFileEvent
import com.intellij.openapi.vfs.newvfs.events.VFileMoveEvent
import com.intellij.openapi.vfs.newvfs.events.VFilePropertyChangeEvent
import java.awt.AWTEvent
import java.awt.Frame
import java.awt.KeyboardFocusManager
import java.awt.Toolkit
import java.awt.event.AWTEventListener
import java.beans.PropertyChangeListener
import java.util.Collections
import java.util.WeakHashMap
import java.util.concurrent.atomic.AtomicBoolean

private const val ACTIVE_WINDOW = "activeWindow"

/**
 * While the app listens, sends the whole snapshot after anything that may have changed it: editors opening, closing
 * or being selected, a file renamed or moved, a project window opening, closing, changing state or the focus moving.
 * A burst of changes sends one snapshot.
 */
internal class BrowserWatcher(
  private val context: IdeContext
) {
  private var life: Disposable? = null
  private val watched = Collections.newSetFromMap(WeakHashMap<Project, Boolean>())
  private val isPending = AtomicBoolean()
  private var lastSent: JsonValue? = null

  /** Starts or stops the reports; the first one follows at once, for the app to compare with. UI thread. */
  fun watch(isWatching: Boolean) {
    stop()
    if (!isWatching) {
      return
    }
    val started = Disposer.newDisposable(context.parent, "intellij-svelte tabs")
    life = started
    listenToApplication(started)
    publish()
  }

  fun stop() {
    life?.let(Disposer::dispose)
    life = null
    watched.clear()
    lastSent = null
  }

  /** Reports soon, once, however many changes ask before then. */
  fun changed() {
    if (isPending.compareAndSet(false, true)) {
      ApplicationManager.getApplication().invokeLater(::publish, ModalityState.any())
    }
  }

  private fun publish() {
    isPending.set(false)
    val current = life ?: return
    if (context.project.isDisposed) {
      return
    }
    windowProjects().filter(watched::add).forEach { listenToProject(it, current) }
    val snapshot = browserSnapshot(context.project)
    val isNew = snapshot != lastSent
    if (isNew) {
      lastSent = snapshot
      context.send(TabsMessage.TABS_CHANGED, snapshot)
    }
  }

  private fun listenToProject(
    project: Project,
    parent: Disposable
  ) {
    val listener =
      object : FileEditorManagerListener {
        override fun fileOpened(
          source: FileEditorManager,
          file: VirtualFile
        ) = changed()

        override fun fileClosed(
          source: FileEditorManager,
          file: VirtualFile
        ) = changed()

        override fun selectionChanged(event: FileEditorManagerEvent) = changed()
      }
    project.messageBus.connect(parent).subscribe(FileEditorManagerListener.FILE_EDITOR_MANAGER, listener)
  }

  private fun listenToApplication(parent: Disposable) {
    val bus = ApplicationManager.getApplication().messageBus.connect(parent)
    bus.subscribe(
      ProjectCloseListener.TOPIC,
      object : ProjectCloseListener {
        override fun projectClosed(project: Project) = changed()
      }
    )
    bus.subscribe(
      VirtualFileManager.VFS_CHANGES,
      object : BulkFileListener {
        override fun after(events: List<VFileEvent>) {
          val isRelocation = events.any { it is VFilePropertyChangeEvent || it is VFileMoveEvent }
          if (isRelocation) {
            changed()
          }
        }
      }
    )
    listenToFrames(parent)
  }

  private fun listenToFrames(parent: Disposable) {
    val focus = PropertyChangeListener { changed() }
    val frames =
      AWTEventListener { event ->
        if (event.source is Frame) {
          changed()
        }
      }
    val focusManager = KeyboardFocusManager.getCurrentKeyboardFocusManager()
    focusManager.addPropertyChangeListener(ACTIVE_WINDOW, focus)
    val mask = AWTEvent.WINDOW_EVENT_MASK or AWTEvent.WINDOW_STATE_EVENT_MASK
    Toolkit.getDefaultToolkit().addAWTEventListener(frames, mask)
    Disposer.register(parent) {
      focusManager.removePropertyChangeListener(ACTIVE_WINDOW, focus)
      Toolkit.getDefaultToolkit().removeAWTEventListener(frames)
    }
  }
}
