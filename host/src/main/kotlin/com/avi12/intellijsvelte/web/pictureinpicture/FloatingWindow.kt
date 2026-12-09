package com.avi12.intellijsvelte.web.pictureinpicture

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.web.offscreen.PageRequest
import com.avi12.intellijsvelte.webview.page.PageSignal
import com.avi12.intellijsvelte.webview.page.PageView
import com.avi12.intellijsvelte.webview.page.PageViewOpening
import com.avi12.intellijsvelte.webview.page.PageViewRequest
import com.avi12.intellijsvelte.webview.page.requestPageView
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.PictureInPictureMessage
import com.avi12.intellijsvelte.wire.web.windows.PictureInPictureEventName
import com.intellij.openapi.util.Disposer
import java.awt.Dimension
import java.awt.Frame
import java.awt.event.ComponentAdapter
import java.awt.event.ComponentEvent
import java.awt.event.WindowAdapter
import java.awt.event.WindowEvent
import javax.swing.JDialog
import javax.swing.WindowConstants

/** The one window that stays above the others, with its page; used on the UI thread only. */
internal class FloatingWindow(
  private val context: IdeContext
) {
  private var view: PageView? = null
  private var dialog: JDialog? = null

  /** Opens the window, or loads the page again in the open one, which keeps its place and size. */
  fun open(data: JsonValue): String? {
    val page = PageRequest.of(data)
    val shown =
      view ?: when (val opening = requestPageView(PageViewRequest(::signalled))) {
        is PageViewOpening.Unavailable -> return opening.message
        is PageViewOpening.Opened -> showInWindow(opening.view, data)
      }
    val failure = page.loadInto(shown)
    val hasFailed = failure != null
    if (hasFailed) {
      close()
    }
    return failure
  }

  fun post(message: JsonValue) {
    view?.post(message)
  }

  /** Closes the window without telling the app: it asked for this. */
  fun close() {
    val closing = dialog
    dialog = null
    closing?.dispose()
    view?.let(Disposer::dispose)
    view = null
  }

  private fun showInWindow(
    created: PageView,
    data: JsonValue
  ): PageView {
    Disposer.register(context.parent, created)
    val window = JDialog(null as Frame?, data.requireString(Field.TITLE))
    window.isAlwaysOnTop = true
    window.defaultCloseOperation = WindowConstants.DISPOSE_ON_CLOSE
    created.component.preferredSize = Dimension(data.requireInt(Field.WIDTH), data.requireInt(Field.HEIGHT))
    window.contentPane.add(created.component)
    window.pack()
    window.setLocationRelativeTo(null)
    window.addWindowListener(
      object : WindowAdapter() {
        override fun windowClosed(event: WindowEvent) = closedByHand(window)
      }
    )
    created.component.addComponentListener(
      object : ComponentAdapter() {
        override fun componentResized(event: ComponentEvent) = report(PictureInPictureEventName.RESIZE)
      }
    )
    view = created
    dialog = window
    window.isVisible = true
    return created
  }

  private fun closedByHand(window: JDialog) {
    val isStillOpen = dialog === window
    if (isStillOpen) {
      report(PictureInPictureEventName.CLOSED)
      close()
    }
  }

  private fun signalled(signal: PageSignal) {
    if (signal is PageSignal.Message) {
      report(PictureInPictureEventName.MESSAGE, signal.data)
    }
  }

  private fun report(
    event: PictureInPictureEventName,
    message: JsonValue = JsonNull
  ) {
    val size = view?.component?.size ?: Dimension()
    val data =
      jsonObject(
        Field.TYPE to event.wireName.toJson(),
        Field.MESSAGE to message,
        Field.WIDTH to size.width.toJson(),
        Field.HEIGHT to size.height.toJson()
      )
    context.send(PictureInPictureMessage.PICTURE_IN_PICTURE_EVENT, data)
  }
}
