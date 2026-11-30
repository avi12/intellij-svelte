package com.avi12.intellijsvelte.clipboard

import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.ide.CopyPasteManager
import java.awt.datatransfer.DataFlavor
import java.awt.datatransfer.StringSelection

/** The system clipboard, as text. */
internal fun clipboardHandlers(): Map<String, IdeHandler> =
  mapOf(
    MessageType.READ_CLIPBOARD to
      { CopyPasteManager.getInstance().getContents<String>(DataFlavor.stringFlavor).toJson() },
    MessageType.WRITE_CLIPBOARD to { data ->
      CopyPasteManager.getInstance().setContents(StringSelection(data.requireString(Field.TEXT)))
      JsonNull
    }
  )
