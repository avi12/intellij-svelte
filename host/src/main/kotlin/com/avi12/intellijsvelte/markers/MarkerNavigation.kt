package com.avi12.intellijsvelte.markers

import com.avi12.intellijsvelte.references.LinkTarget
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.ui.popup.JBPopupFactory
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.ui.ColoredListCellRenderer
import com.intellij.ui.awt.RelativePoint
import java.awt.event.MouseEvent
import javax.swing.JList

/**
 * A click on a gutter icon: the one place opens, or the several are listed to choose from, under the pointer, or in
 * the middle of the focused window when the keyboard pressed the icon.
 */
internal fun navigate(
  project: Project,
  event: MouseEvent?,
  targets: List<LinkTarget>
) {
  targets.singleOrNull()?.let {
    open(project, it)
    return
  }
  val chooser =
    JBPopupFactory
      .getInstance()
      .createPopupChooserBuilder(targets)
      .setRenderer(TargetRenderer())
      .setItemChosenCallback { open(project, it) }
      .createPopup()
  event?.let { chooser.show(RelativePoint(it)) } ?: chooser.showInFocusCenter()
}

private class TargetRenderer : ColoredListCellRenderer<LinkTarget>() {
  override fun customizeCellRenderer(
    list: JList<out LinkTarget>,
    value: LinkTarget,
    index: Int,
    isSelected: Boolean,
    hasFocus: Boolean
  ) {
    append(labelOf(value))
  }
}

private fun open(
  project: Project,
  target: LinkTarget
) {
  val file = LocalFileSystem.getInstance().findFileByPath(target.path) ?: return
  val length = FileDocumentManager.getInstance().getDocument(file)?.textLength ?: 0
  OpenFileDescriptor(project, file, target.start.coerceAtMost(length)).navigate(true)
}

/** The file's name and the line the place is on. */
private fun labelOf(target: LinkTarget): String {
  val name = target.path.substringAfterLast('/')
  val file = LocalFileSystem.getInstance().findFileByPath(target.path) ?: return name
  val document = FileDocumentManager.getInstance().getDocument(file) ?: return name
  val line = document.getLineNumber(target.start.coerceAtMost(document.textLength)) + 1
  return "$name:$line"
}
