package com.avi12.intellijsvelte.surface

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import javax.swing.JComponent

/**
 * The places the app can fill, by name, and what each one shows. Used on the UI thread only. A root that arrives
 * before its surface is open is kept and shown when it opens.
 */
internal class SurfaceRegistry(
  private val send: (type: String, data: JsonValue) -> Unit
) {
  private val views = HashMap<String, SurfaceView>()
  private val roots = HashMap<String, JComponent>()
  private var failure: String? = null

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

  fun fail(reason: String) {
    failure = reason
    views.values.forEach { it.showFailure(reason) }
  }

  private fun payload(surface: String): JsonValue = jsonObject(Field.SURFACE to surface.toJson())
}
