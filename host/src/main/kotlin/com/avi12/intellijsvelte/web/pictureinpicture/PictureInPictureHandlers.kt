package com.avi12.intellijsvelte.web.pictureinpicture

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.ide.SessionResources
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.web.offscreen.failureAnswer
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.PictureInPictureMessage
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.application.EDT
import com.intellij.openapi.application.ModalityState
import com.intellij.openapi.components.service
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** The messages of documentPictureInPicture. */
internal fun IdeContext.pictureInPictureHandlers(): Map<String, IdeHandler> {
  val floating = FloatingWindow(this)
  project.service<SessionResources>().onEnd {
    ApplicationManager.getApplication().invokeLater(floating::close, ModalityState.any())
  }
  return mapOf(
    PictureInPictureMessage.OPEN_PICTURE_IN_PICTURE to { data ->
      failureAnswer(withContext(Dispatchers.EDT) { floating.open(data) })
    },
    PictureInPictureMessage.CLOSE_PICTURE_IN_PICTURE to { _ ->
      withContext(Dispatchers.EDT) { floating.close() }
      JsonNull
    },
    PictureInPictureMessage.POST_PICTURE_IN_PICTURE_MESSAGE to { data ->
      withContext(Dispatchers.EDT) { floating.post(data.member(Field.MESSAGE)) }
      JsonNull
    }
  )
}
