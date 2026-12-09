package com.avi12.intellijsvelte.search

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.PanelsMessage
import com.intellij.openapi.project.Project
import java.util.concurrent.atomic.AtomicBoolean

/** One opening of the search, as `chrome.omnibox` sees it: it ends entered, or else cancelled. */
internal class OmniboxInput(
  private val project: Project
) {
  private val isActive = AtomicBoolean()

  fun typed(text: String) {
    if (text.isNotEmpty()) {
      isActive.set(true)
    }
  }

  fun entered(content: String) {
    isActive.set(false)
    tell(PanelsMessage.OMNIBOX_ENTERED, jsonObject(Field.TEXT to content.toJson()))
  }

  fun close() {
    if (isActive.getAndSet(false)) {
      tell(PanelsMessage.OMNIBOX_CANCELLED, jsonObject())
    }
  }

  /** Never waits. */
  private fun tell(
    messageType: String,
    data: JsonValue
  ) {
    NodeQuery.request(project, messageType, data)
  }
}
