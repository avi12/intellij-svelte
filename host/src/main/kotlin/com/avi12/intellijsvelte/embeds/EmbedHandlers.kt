package com.avi12.intellijsvelte.embeds

import com.avi12.intellijsvelte.documents.requireFile
import com.avi12.intellijsvelte.documents.textEditorsOf
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.EDT
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.ex.EditorEx
import com.intellij.openapi.editor.impl.EditorEmbeddedComponentManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private fun blockProperties(
  document: Document,
  afterLine: Int
): EditorEmbeddedComponentManager.Properties {
  val anchor = embedAnchor(document.lineCount, afterLine, document::getLineStartOffset, document::getLineEndOffset)
  return EditorEmbeddedComponentManager.Properties(
    EditorEmbeddedComponentManager.ResizePolicy.none(),
    null,
    !anchor.isAbove,
    anchor.isAbove,
    true,
    true,
    0,
    anchor.offset
  )
}

private suspend fun embedSurface(
  project: Project,
  store: EmbedStore,
  data: JsonValue
): JsonValue {
  val path = data.requireString(Field.PATH)
  val afterLine = data.requireInt(Field.AFTER_LINE)
  val surface = data.requireString(Field.SURFACE)
  val file = requireFile(path)
  return withContext(Dispatchers.EDT) {
    val editor =
      textEditorsOf(project, file).filterIsInstance<EditorEx>().firstOrNull()
        ?: error("$path is not open in an editor: open it (openFile) before mounting an embed in it")
    val surfaces = project.service<HostService>().surfaces
    val panel = EmbedPanel(surfaces.open(surface).component)
    val document = editor.document
    val properties = blockProperties(document, afterLine)
    val block = EditorEmbeddedComponentManager.getInstance().addComponent(editor, panel, properties)
    // Closing tells the app to unmount; forgetting the root keeps a later surface of this name from showing it.
    val release = {
      surfaces.close(surface)
      surfaces.mount(surface, null)
    }
    val isBlockMissing = block == null
    if (isBlockMissing) {
      release()
      error("The editor of $path cannot show an embed")
    }
    panel.follow(block)
    jsonObject(Field.EMBED_ID to store.add(block, panel, release).toJson())
  }
}

private suspend fun moveEmbed(
  project: Project,
  store: EmbedStore,
  data: JsonValue
) {
  val id = data.requireInt(Field.EMBED_ID)
  val afterLine = data.requireInt(Field.AFTER_LINE)
  val path = data.member(Field.PATH).stringOrNull()
  val file = path?.let(::requireFile)
  withContext(Dispatchers.EDT) {
    val block = store.blockOf(id) ?: error("No embed $id: it was disposed, or its editor closed")
    val isStayingPut = file == null
    val editor =
      if (isStayingPut) {
        block.editor as? EditorEx
      } else {
        textEditorsOf(project, file).filterIsInstance<EditorEx>().firstOrNull()
      } ?: error("${path ?: "The file of embed $id"} is not open in an editor: open it (openFile) before moving to it")
    val panel = store.panelOf(id) ?: error("Embed $id has no content to move")
    val document = editor.document
    val properties = blockProperties(document, afterLine)
    val moved = EditorEmbeddedComponentManager.getInstance().addComponent(editor, panel, properties)
    moved ?: error("The editor cannot show embed $id")
    panel.follow(moved)
    store.replace(id, moved)
  }
}

/**
 * Surfaces shown as blocks between the lines of an editor, as wide as the editor and as tall as their content
 * (lines count from 0). An embed goes when the app disposes it, with its editor, and when the app's process ends.
 */
internal fun embedHandlers(context: IdeContext): Map<String, IdeHandler> {
  val project = context.project
  val store = EmbedStore()
  Disposer.register(context.parent, store::clear)
  project.service<SessionResources>().onEnd {
    ApplicationManager.getApplication().invokeLater(store::clear, ModalityState.any())
  }
  return mapOf(
    MessageType.EMBED_SURFACE to { data -> embedSurface(project, store, data) },
    MessageType.MOVE_EMBED to { data ->
      moveEmbed(project, store, data)
      JsonNull
    },
    MessageType.DISPOSE_EMBED to { data ->
      val id = data.requireInt(Field.EMBED_ID)
      withContext(Dispatchers.EDT) { store.remove(id) }
      JsonNull
    }
  )
}
