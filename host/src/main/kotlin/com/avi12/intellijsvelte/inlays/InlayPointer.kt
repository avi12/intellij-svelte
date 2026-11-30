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
  private var hovered: ImageInlayRenderer? = null

  override fun mouseMoved(event: EditorMouseEvent) {
    val renderer = rendererAt(event)
    val isSameRenderer = renderer === hovered
    if (isSameRenderer) {
      return
    }
    // Only an editor that showed one of these tooltips or cursors has it taken back
    val hasEffect = hovered != null
    hovered = renderer
    val isStillIdle = renderer == null && !hasEffect
    if (isStillIdle) {
      return
    }
    event.editor.contentComponent.toolTipText = renderer?.item?.tooltip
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

  private fun rendererAt(event: EditorMouseEvent): ImageInlayRenderer? =
    (event.inlay?.renderer as? ImageInlayRenderer)?.takeIf { event.editor.project == project }
}
