package com.avi12.intellijsvelte.surface

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import javax.swing.JComponent
import javax.swing.Timer

/**
 * The places the app can fill, by name, and what each one shows. Used on the UI thread only. A root that arrives
 * before its surface is open is kept and shown when it opens.
 */
internal class SurfaceRegistry(
  private val send: (type: String, data: JsonValue) -> Unit
) {
  private val views = HashMap<String, SurfaceView>()
  private val roots = HashMap<String, JComponent>()
  private val clearing = HashMap<String, Timer>()
  private var failure: String? = null

  /** Whether the places say why there is no app instead of showing it. */
  val isFailing: Boolean
    get() = failure != null

  fun open(surface: String): SurfaceView {
    val view = SurfaceView()
    views[surface] = view
    val reason = failure
    val isHealthy = reason == null
    if (isHealthy) {
      view.showContent(roots[surface])
    } else {
      view.showFailure(reason)
    }
    send(MessageType.SURFACE_OPENED, payload(surface))
    return view
  }

  fun close(surface: String) {
    views.remove(surface) ?: return
    send(MessageType.SURFACE_CLOSED, payload(surface))
  }

  /** Closes the surface only if [view] is the one on it: a place the toolbar rebuilt has opened it again already. */
  fun closeView(
    surface: String,
    view: SurfaceView
  ) {
    val isCurrent = views[surface] === view
    if (isCurrent) {
      close(surface)
    }
  }

  fun mount(
    surface: String,
    content: JComponent?
  ) {
    val isRemoval = content == null
    if (isRemoval) {
      roots.remove(surface)
    } else {
      roots[surface] = content
    }
    val isHealthy = failure == null
    if (isHealthy) {
      views[surface]?.showContent(content)
    }
  }

  /**
   * The root the app commits, which is empty while it swaps a component for its new version, or runs again after an
   * edit no component takes alone: the content on show stays, and the note that there is none comes only if nothing
   * replaces it within [CLEAR_AFTER_MS].
   */
  fun mountSoon(
    surface: String,
    content: JComponent?
  ) {
    clearing.remove(surface)?.stop()
    val hasContent = content != null
    if (hasContent) {
      mount(surface, content)
      return
    }
    val timer =
      Timer(CLEAR_AFTER_MS) {
        clearing.remove(surface)
        mount(surface, null)
      }
    timer.isRepeats = false
    clearing[surface] = timer
    timer.start()
  }

  /** Says why the app stopped, in every place; with [isKeepingContent], only in those that show nothing of it. */
  fun fail(
    reason: String,
    isKeepingContent: Boolean = false
  ) {
    failure = reason
    for ((surface, view) in views) {
      val isKept = isKeepingContent && surface in roots
      if (!isKept) {
        view.showFailure(reason)
      }
    }
  }

  /** The app starts afresh: what is on show is empty again, and the app is told which places are open. */
  fun recover() {
    roots.clear()
    reannounce()
  }

  /** The app got through to the host: what it failed with before is over, and it is told which places are open. */
  fun healed() {
    if (isFailing) {
      reannounce()
    }
  }

  /** A new run of the app takes over what is on show, and is told which places are open. */
  fun reannounce() {
    failure = null
    clearing.values.forEach(Timer::stop)
    clearing.clear()
    for ((surface, view) in views) {
      view.showContent(roots[surface])
      send(MessageType.SURFACE_OPENED, payload(surface))
    }
  }

  private fun payload(surface: String): JsonValue = jsonObject(Field.SURFACE to surface.toJson())

  private companion object {
    const val CLEAR_AFTER_MS = 15_000
  }
}
