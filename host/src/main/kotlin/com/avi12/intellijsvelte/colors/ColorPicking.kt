package com.avi12.intellijsvelte.colors

import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.process.onUiThread
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.RangeMarker
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import com.intellij.ui.ColorChooserService
import com.intellij.ui.picker.ColorListener
import java.awt.Color
import java.util.UUID

/**
 * One opening of the color picker on a color of the document. Each pick asks the app how to write it and puts the
 * answer in place of the last one, never waiting on the UI thread; the picks of one opening undo as one step.
 */
internal class ColorPicking(
  private val project: Project,
  private val editor: Editor,
  private val provider: String,
  private val initial: DocumentColor
) {
  private var written: RangeMarker? = null
  private var picks = 0

  // One per opening, so its picks merge into one undo step and the next opening starts another
  private val undoGroup = "intellij-svelte.color.${UUID.randomUUID()}"

  fun open() {
    val isStale = initial.end > editor.document.textLength
    if (isStale) {
      return
    }
    written = editor.document.createRangeMarker(initial.start, initial.end)
    service<ColorChooserService>().showPopup(
      project,
      initial.color,
      editor,
      ColorListener { color, _ -> color?.let(::pick) },
      true
    )
  }

  /** On the UI thread, as the picker reports. */
  private fun pick(color: Color) {
    val range = written?.takeIf { it.isValid } ?: return
    val file = FileDocumentManager.getInstance().getFile(editor.document) ?: return
    val ticket = ++picks
    val change =
      mapOf(
        Field.START to range.startOffset.toJson(),
        Field.END to range.endOffset.toJson(),
        Field.COLOR to CssHex.format(color).toJson()
      )
    val snapshot = DocumentSnapshot.of(file, editor.document)
    NodeQuery
      .request(project, MessageType.COLOR_PRESENTATION, snapshot.toRequest(provider, offset = null, change))
      .thenAccept { answer ->
        val text = answer.stringOrNull() ?: return@thenAccept
        onUiThread(project) {
          // A later pick is on its way: this answer would only flicker
          val isLatest = ticket == picks
          if (isLatest) {
            write(text)
          }
        }
      }
  }

  private fun write(text: String) {
    val range = written?.takeIf { it.isValid } ?: return
    val start = range.startOffset
    WriteCommandAction
      .writeCommandAction(project)
      .withName("Change Color")
      .withGroupId(undoGroup)
      .run<RuntimeException> {
        editor.document.replaceString(start, range.endOffset, text)
        written = editor.document.createRangeMarker(start, start + text.length)
      }
  }
}
