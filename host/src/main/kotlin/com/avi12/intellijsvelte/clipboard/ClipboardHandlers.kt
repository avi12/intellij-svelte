package com.avi12.intellijsvelte.clipboard

import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.blocking
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.ide.CopyPasteManager
import com.intellij.util.ui.ImageUtil
import java.awt.Image
import java.awt.datatransfer.DataFlavor
import java.awt.datatransfer.Transferable
import java.awt.datatransfer.UnsupportedFlavorException
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.util.Base64
import javax.imageio.ImageIO
import javax.swing.ImageIcon

private const val PNG_FORMAT = "png"

/** One thing put on the clipboard in several formats at once. */
private class ClipboardContent(
  private val formats: Map<DataFlavor, Any>
) : Transferable {
  override fun getTransferDataFlavors(): Array<DataFlavor> = formats.keys.toTypedArray()

  override fun isDataFlavorSupported(flavor: DataFlavor): Boolean = flavor in formats

  override fun getTransferData(flavor: DataFlavor): Any = formats[flavor] ?: throw UnsupportedFlavorException(flavor)
}

private fun encodePng(image: Image): String {
  // The system hands out images that load lazily; ImageIcon waits for the pixels.
  val buffered = ImageUtil.toBufferedImage(ImageIcon(image).image)
  val bytes = ByteArrayOutputStream()
  ImageIO.write(buffered, PNG_FORMAT, bytes)
  return Base64.getEncoder().encodeToString(bytes.toByteArray())
}

private suspend fun readItems(): JsonValue =
  blocking {
    val clipboard = CopyPasteManager.getInstance()
    val members =
      listOfNotNull(
        clipboard.getContents<String>(DataFlavor.stringFlavor)?.let { Field.TEXT to it.toJson() },
        clipboard.getContents<String>(DataFlavor.fragmentHtmlFlavor)?.let { Field.HTML to it.toJson() },
        clipboard.getContents<Image>(DataFlavor.imageFlavor)?.let { Field.PNG to encodePng(it).toJson() }
      )
    JsonObject(LinkedHashMap(members.toMap()))
  }

private suspend fun write(data: JsonValue): JsonValue {
  val formats = LinkedHashMap<DataFlavor, Any>()
  data.member(Field.TEXT).stringOrNull()?.let { formats[DataFlavor.stringFlavor] = it }
  data.member(Field.HTML).stringOrNull()?.let {
    formats[DataFlavor.fragmentHtmlFlavor] = it
    formats[DataFlavor.allHtmlFlavor] = it
  }
  data.member(Field.PNG).stringOrNull()?.let { png ->
    val bytes = Base64.getDecoder().decode(png)
    val image = blocking { ImageIO.read(ByteArrayInputStream(bytes)) }
    formats[DataFlavor.imageFlavor] = requireNotNull(image) { "The image/png of the ClipboardItem is not a PNG" }
  }
  CopyPasteManager.getInstance().setContents(ClipboardContent(formats))
  return JsonNull
}

/** The system clipboard: text, HTML and images. */
internal fun clipboardHandlers(): Map<String, IdeHandler> =
  mapOf(
    MessageType.READ_CLIPBOARD to
      { CopyPasteManager.getInstance().getContents<String>(DataFlavor.stringFlavor).toJson() },
    MessageType.READ_CLIPBOARD_ITEMS to { readItems() },
    MessageType.WRITE_CLIPBOARD to { data -> write(data) }
  )
