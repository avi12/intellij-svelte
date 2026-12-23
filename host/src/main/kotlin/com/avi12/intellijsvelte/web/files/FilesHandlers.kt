package com.avi12.intellijsvelte.web.files

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.wire.web.FilesMessage

/** The messages of the file system pickers and the web's `document`: the IDE's choosers and its window. */
internal fun IdeContext.filesHandlers(): Map<String, IdeHandler> {
  val windowWatcher = state.keep { WindowStateWatcher(this) }
  return mapOf(
    FilesMessage.CHOOSE_FILES to { data -> chooseFiles(ChooserRequest.from(data)) },
    FilesMessage.READ_WINDOW_STATE to { windowWatcher.start() }
  )
}
