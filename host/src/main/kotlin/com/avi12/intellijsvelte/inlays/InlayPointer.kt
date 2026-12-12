package com.avi12.intellijsvelte.inlays

import com.intellij.openapi.editor.event.EditorMouseEvent
import com.intellij.openapi.editor.event.EditorMouseListener
import com.intellij.openapi.editor.event.EditorMouseMotionListener
import com.intellij.openapi.editor.ex.EditorEx
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import java.awt.Cursor
import javax.swing.SwingUtilities

/** What the pointer does on one of the app's pictures: its tooltip, and the file a click opens. */
internal class InlayPointer(
  private val project: Project
) : EditorMouseListener,
  EditorMouseMotionListener {
  private var hovered: Any? = null

  override fun mouseMoved(event: EditorMouseEvent) {
    val renderer = rendererAt(event)
    val rangeHover = rangeHoverAt(event).takeIf { renderer == null }
    val target: Any? = renderer ?: rangeHover
    val isSameTarget = target == hovered
    if (isSameTarget) {
      return
    }
    // Only an editor that showed one of these tooltips or cursors has it taken back
    val hasEffect = hovered != null
    hovered = target
    val isStillIdle = target == null && !hasEffect
    if (isStillIdle) {
      return
    }
    event.editor.contentComponent.toolTipText = renderer?.item?.tooltip ?: rangeHover
    val cursor = renderer?.item?.onClickOpen?.let { Cursor.getPredefinedCursor(Cursor.HAND_CURSOR) }
    (event.editor as? EditorEx)?.setCustomCursor(InlayPointer::class.java, cursor)
  }

  override fun mouseClicked(event: EditorMouseEvent) {
    val target = rendererAt(event)?.item?.onClickOpen ?: return
    if (!SwingUtilities.isLeftMouseButton(event.mouseEvent)) {
      return
    }
    val file = LocalFileSystem.getInstance().findFileByPath(target.path) ?: return
    event.consume()
    OpenFileDescriptor(project, file, target.line, 0).navigate(true)
  }

  /** The hover of a preview's range under the pointer, when it rests on text. */
  private fun rangeHoverAt(event: EditorMouseEvent): String? {
    val isOverOwnText = event.isOverText && event.editor.project == project
    return PreviewHighlighters.hoverAt(event.editor, event.offset).takeIf { isOverOwnText }
  }

  private fun rendererAt(event: EditorMouseEvent): AppInlayRenderer? =
    (event.inlay?.renderer as? AppInlayRenderer)?.takeIf { event.editor.project == project }
}
