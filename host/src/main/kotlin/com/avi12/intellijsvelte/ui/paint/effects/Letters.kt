package com.avi12.intellijsvelte.ui.paint.effects

import com.intellij.ui.Graphics2DDelegate
import java.awt.Color
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.Image
import java.awt.Paint
import java.awt.Shape
import java.awt.image.ImageObserver

/** Draws the letters of a component and nothing else, whatever color it asks for: the shape `background-clip: text` cuts along. */
internal class Letters(
  private val pen: Graphics2D
) : Graphics2DDelegate(pen) {
  init {
    pen.color = Color.BLACK
  }

  override fun create(): Graphics = Letters(pen.create() as Graphics2D)

  override fun create(
    x: Int,
    y: Int,
    width: Int,
    height: Int
  ): Graphics = Letters(pen.create(x, y, width, height) as Graphics2D)

  override fun setColor(color: Color?) = Unit

  override fun setPaint(paint: Paint?) = Unit

  override fun fill(shape: Shape?) = Unit

  override fun draw(shape: Shape?) = Unit

  override fun fillRect(
    x: Int,
    y: Int,
    width: Int,
    height: Int
  ) = Unit

  override fun drawLine(
    x1: Int,
    y1: Int,
    x2: Int,
    y2: Int
  ) = Unit

  override fun drawImage(
    image: Image?,
    x: Int,
    y: Int,
    observer: ImageObserver?
  ): Boolean = true

  override fun drawImage(
    image: Image?,
    x: Int,
    y: Int,
    width: Int,
    height: Int,
    observer: ImageObserver?
  ): Boolean = true
}
