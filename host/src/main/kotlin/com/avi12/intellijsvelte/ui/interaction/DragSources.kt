package com.avi12.intellijsvelte.ui.interaction

import java.awt.datatransfer.DataFlavor
import java.awt.datatransfer.Transferable
import java.awt.datatransfer.UnsupportedFlavorException
import java.awt.event.MouseAdapter
import java.awt.event.MouseEvent
import java.io.File
import java.net.URI
import javax.swing.JComponent
import javax.swing.SwingUtilities
import javax.swing.TransferHandler

/** What the drag in progress carries, when it started on a component of this plugin. */
internal data class DragPayload(
  val data: Map<String, String>,
  val selected: ItemsSelected
) {
  val files: List<File>
    get() = urisIn(data[URI_LIST_TYPE].orEmpty()).mapNotNull { runCatching { File(URI(it)) }.getOrNull() }
}

/** Text and files, for editors and other apps; the plugin's own types reach its targets through [ActiveDrag]. */
private class DragTransferable(
  private val payload: DragPayload
) : Transferable {
  private val files = payload.files

  override fun getTransferDataFlavors(): Array<DataFlavor> =
    listOfNotNull(DataFlavor.stringFlavor, DataFlavor.javaFileListFlavor.takeIf { files.isNotEmpty() })
      .toTypedArray()

  override fun isDataFlavorSupported(flavor: DataFlavor): Boolean = flavor in transferDataFlavors

  override fun getTransferData(flavor: DataFlavor): Any {
    val isText = flavor == DataFlavor.stringFlavor
    return when {
      isText -> payload.data[TEXT_TYPE].orEmpty()
      isDataFlavorSupported(flavor) -> files
      else -> throw UnsupportedFlavorException(flavor)
    }
  }
}

/** One drag at a time per IDE; set from its start to its end, on the UI thread. */
internal object ActiveDrag {
  var payload: DragPayload? = null
}

/** The Swing side of a draggable component: what it hands out, and being told how the drag ended. */
internal class DragSource(
  private val payload: () -> DragPayload,
  private val ended: (dropEffect: String) -> Unit
) : TransferHandler() {
  override fun getSourceActions(component: JComponent): Int = COPY_OR_MOVE

  override fun createTransferable(component: JComponent): Transferable {
    val dragged = payload()
    ActiveDrag.payload = dragged
    return DragTransferable(dragged)
  }

  override fun exportDone(
    source: JComponent,
    data: Transferable?,
    action: Int
  ) {
    ActiveDrag.payload = null
    ended(
      when (action) {
        COPY -> "copy"
        MOVE -> "move"
        else -> "none"
      }
    )
  }
}

/**
 * Starts a drag for components Swing has none for. A pointer event goes to the deepest component, so every control
 * listens and drags its nearest draggable ancestor.
 */
internal object DragGestures : MouseAdapter() {
  const val KEY = "intellij-svelte.draggable"

  fun install(control: JComponent) = control.addMouseMotionListener(this)

  override fun mouseDragged(event: MouseEvent) {
    val source =
      generateSequence(event.component) { it.parent }
        .filterIsInstance<JComponent>()
        .firstOrNull { it.getClientProperty(KEY) == true }
        ?: return
    val here = SwingUtilities.convertMouseEvent(event.component, event, source)
    source.transferHandler?.exportAsDrag(source, here, TransferHandler.COPY)
  }
}
