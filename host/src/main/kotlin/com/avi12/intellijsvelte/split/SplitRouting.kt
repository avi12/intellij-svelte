package com.avi12.intellijsvelte.split

import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Capability
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.FrameCodec
import com.avi12.intellijsvelte.wire.MessageType
import com.avi12.intellijsvelte.wire.RequestFrame

/** Which side of remote development a line of the app is for. Whatever is not for the screen stays by the project. */
internal object SplitRouting {
  /** The frontend numbers its requests from here, so the app's answers to the two sides never share an id. */
  const val FRONTEND_FIRST_ID = 1 shl 30

  /** Between the hosts alone: the app's process was replaced, so the frontend opens its surfaces again. */
  const val APP_RESTARTED = "splitAppRestarted"

  private val SCREEN_TYPES =
    setOf(
      MessageType.COMMIT,
      MessageType.FOCUS_ELEMENT,
      MessageType.NOTIFY,
      MessageType.CLOSE_NOTIFICATION,
      MessageType.SHOW_MESSAGE,
      MessageType.SHOW_INPUT,
      MessageType.UPDATE_STATUS_BAR_WIDGET,
      MessageType.SET_STATUS_BAR_MESSAGE,
      MessageType.POST_WEB_VIEW_MESSAGE,
      MessageType.DRAW_CANVAS,
      MessageType.MEASURE_CANVAS_TEXT,
      MessageType.READ_CANVAS_PIXELS,
      MessageType.PRESENT_CANVAS_FRAME,
      MessageType.COPY_CANVAS,
      MessageType.READ_CLIPBOARD,
      MessageType.READ_CLIPBOARD_ITEMS,
      MessageType.WRITE_CLIPBOARD,
      MessageType.LIST_FONTS,
      MessageType.READ_THEME_COLORS,
      MessageType.READ_ICON,
      MessageType.READ_IMAGE,
      MessageType.OPEN_IN_BROWSER,
      MessageType.OPEN_AUDIO_OUTPUT,
      MessageType.WRITE_AUDIO_OUTPUT,
      MessageType.CONTROL_AUDIO_OUTPUT,
      MessageType.OPEN_AUDIO_INPUT,
      MessageType.CLOSE_AUDIO
    )

  /** The browser draws web views on the screen, so its side says whether there is one. */
  private val SCREEN_CAPABILITIES = setOf(Capability.BROWSER)

  private fun isAboutScreen(request: RequestFrame): Boolean {
    val isAsking = request.type == MessageType.READ_CAPABILITY
    return isAsking && request.data.member(Field.CAPABILITY).stringOrNull() in SCREEN_CAPABILITIES
  }

  fun firstId(side: SplitSide): Int {
    val isFrontend = side == SplitSide.FRONTEND
    return if (isFrontend) {
      FRONTEND_FIRST_ID
    } else {
      0
    }
  }

  fun isForFrontend(line: String): Boolean {
    val frame = runCatching { FrameCodec.decode(line) }.getOrNull() ?: return false
    val isRequest = frame is RequestFrame
    return if (isRequest) {
      frame.type in SCREEN_TYPES || isAboutScreen(frame)
    } else {
      frame.id >= FRONTEND_FIRST_ID
    }
  }

  fun restartedLine(): String = FrameCodec.encode(RequestFrame(-1, APP_RESTARTED))
}
