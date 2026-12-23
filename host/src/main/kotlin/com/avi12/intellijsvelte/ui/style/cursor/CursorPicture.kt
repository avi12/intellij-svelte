package com.avi12.intellijsvelte.ui.style.cursor

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.effects.BackgroundImage
import java.awt.Cursor
import java.awt.geom.Point2D

/** A `url()` of `cursor`, and the point of its picture that clicks. */
internal data class CursorPicture(
  val uri: String,
  val x: Double = 0.0,
  val y: Double = 0.0
) {
  private val made by lazy {
    val picture = BackgroundImage.Picture(uri).bitmap()
    picture?.let { CustomCursors.of(it, Point2D.Double(x, y)) }
  }

  /** The cursor, or null when the picture does not decode or the system takes none. */
  fun cursor(): Cursor? = made

  companion object {
    /** The pictures of a `cursor` value that starts with some; a keyword alone has none. */
    fun listOf(json: JsonValue): List<CursorPicture> =
      json.itemsOrEmpty().mapNotNull { item ->
        val uri = item.member("uri").stringOrNull()
        uri?.let { CursorPicture(it, item.member("x").doubleOrNull() ?: 0.0, item.member("y").doubleOrNull() ?: 0.0) }
      }
  }
}
