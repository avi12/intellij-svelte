package com.avi12.intellijsvelte.embeds

import com.intellij.openapi.actionSystem.CommonDataKeys
import com.intellij.openapi.actionSystem.DataSink
import com.intellij.openapi.actionSystem.PlatformDataKeys
import com.intellij.openapi.actionSystem.UiDataProvider
import java.awt.BorderLayout
import javax.swing.JComponent
import javax.swing.JPanel

/**
 * Keeps the keys typed in an embed out of the editor around it. The embed's components sit inside the editor, so
 * the IDE's actions would find that editor as theirs, and Backspace, Delete or Enter in a text field would edit the
 * file; to them there is no editor here, and the component with the focus takes the key.
 */
internal class EditorShield(
  content: JComponent
) : JPanel(BorderLayout()),
  UiDataProvider {
  init {
    isOpaque = false
    add(content, BorderLayout.CENTER)
  }

  override fun uiDataSnapshot(sink: DataSink) {
    sink.setNull(CommonDataKeys.EDITOR)
    sink.setNull(CommonDataKeys.HOST_EDITOR)
    sink.setNull(CommonDataKeys.CARET)
    // The editor also answers Delete, Cut, Copy and Paste through these, apart from being the context's editor
    sink.setNull(PlatformDataKeys.DELETE_ELEMENT_PROVIDER)
    sink.setNull(PlatformDataKeys.CUT_PROVIDER)
    sink.setNull(PlatformDataKeys.COPY_PROVIDER)
    sink.setNull(PlatformDataKeys.PASTE_PROVIDER)
    // And its file is what Delete would remove, finding nothing else to
    sink.setNull(CommonDataKeys.VIRTUAL_FILE)
    sink.setNull(CommonDataKeys.VIRTUAL_FILE_ARRAY)
    sink.setNull(CommonDataKeys.PSI_FILE)
    sink.setNull(CommonDataKeys.PSI_ELEMENT)
  }
}
