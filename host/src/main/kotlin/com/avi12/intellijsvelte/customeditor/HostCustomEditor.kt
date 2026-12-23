package com.avi12.intellijsvelte.customeditor

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.openapi.fileEditor.FileEditor
import com.intellij.openapi.fileEditor.FileEditorState
import com.intellij.openapi.util.UserDataHolderBase
import com.intellij.openapi.vfs.VirtualFile
import java.beans.PropertyChangeListener
import javax.swing.JComponent

/**
 * A tab the app fills. The component edits the file through its document, so the IDE tracks what is unsaved and
 * there is no state to keep here.
 *
 * @param shape What the tab was built from.
 * @param title The editor's title as the settings now say it.
 */
internal class HostCustomEditor(
  private val tabs: CustomEditorTabs,
  private val tab: TabSurface,
  val shape: CustomEditorShape,
  private val title: () -> String
) : UserDataHolderBase(),
  FileEditor,
  HostExtension {
  override fun getComponent(): JComponent = tab.view

  override fun getPreferredFocusedComponent(): JComponent = tab.view

  override fun getName(): String = title()

  override fun getFile(): VirtualFile = tab.file

  override fun setState(state: FileEditorState) = Unit

  override fun isModified(): Boolean = false

  override fun isValid(): Boolean = tab.file.isValid

  override fun addPropertyChangeListener(listener: PropertyChangeListener) = Unit

  override fun removePropertyChangeListener(listener: PropertyChangeListener) = Unit

  override fun dispose() = tabs.release(tab)
}
