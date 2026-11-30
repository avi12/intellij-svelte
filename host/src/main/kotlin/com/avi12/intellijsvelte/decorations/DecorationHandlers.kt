package com.avi12.intellijsvelte.decorations

import com.avi12.intellijsvelte.documents.requireDocument
import com.avi12.intellijsvelte.documents.requireFile
import com.avi12.intellijsvelte.ide.HostSender
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.EDT
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.impl.DocumentMarkupModel
import com.intellij.openapi.editor.markup.HighlighterTargetArea
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private fun areaOf(span: TextSpan): HighlighterTargetArea =
  HighlighterTargetArea.LINES_IN_RANGE.takeIf { span.isWholeLines } ?: HighlighterTargetArea.EXACT_RANGE

private fun reportClick(
  send: HostSender,
  id: Int,
  line: Int
) = send(MessageType.HIGHLIGHTER_CLICKED, jsonObject(Field.HIGHLIGHTER_ID to id.toJson(), Field.LINE to line.toJson()))

private suspend fun addHighlighters(
  project: Project,
  store: HighlighterStore,
  send: HostSender,
  data: JsonValue
): JsonValue {
  val file = requireFile(data.requireString(Field.PATH))
  val ranges = data.member(Field.RANGES).itemsOrEmpty().map(HighlightRanges::parse)
  return withContext(Dispatchers.EDT) {
    val style = HighlighterStyle(data.member(Field.STYLE))
    val document = requireDocument(file)
    val markup = DocumentMarkupModel.forDocument(document, project, true)
    val shape =
      TextShape(document.textLength, document.lineCount, document::getLineStartOffset, document::getLineEndOffset)
    val id = store.reserveId()
    val highlighters =
      ranges.mapNotNull { HighlightRanges.resolve(it, shape) }.map { span ->
        markup.addRangeHighlighter(span.start, span.end, style.layer, style.attributes, areaOf(span)).also {
          it.lineMarkerRenderer = style.gutterRenderer(it)
          it.gutterIconRenderer =
            style.gutterIcon?.let { icon ->
              val onClick = { reportClick(send, id, document.getLineNumber(it.startOffset)) }
              HostGutterIcon(icon, style.tooltip, onClick.takeIf { style.isClickable })
            }
        }
      }
    store.add(id, highlighters)
    jsonObject(Field.HIGHLIGHTER_ID to id.toJson())
  }
}

/**
 * Marks on a file's text, kept on the document so every editor of the file shows them (lines count from 0). They
 * go when the app removes them, when its process ends and when the project closes.
 */
internal fun decorationHandlers(context: IdeContext): Map<String, IdeHandler> {
  val project = context.project
  val store = HighlighterStore()
  Disposer.register(context.parent, store::clear)
  project.service<SessionResources>().onEnd {
    ApplicationManager.getApplication().invokeLater(store::clear, ModalityState.any())
  }
  return mapOf(
    MessageType.ADD_HIGHLIGHTERS to { data -> addHighlighters(project, store, context.send, data) },
    MessageType.REMOVE_HIGHLIGHTERS to { data ->
      val id = data.requireInt(Field.HIGHLIGHTER_ID)
      withContext(Dispatchers.EDT) { store.remove(id) }
      JsonNull
    }
  )
}
