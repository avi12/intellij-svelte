package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.paint.picture.NaturalSize
import com.avi12.intellijsvelte.ui.paint.picture.PicturePainter
import com.avi12.intellijsvelte.ui.style.box.PictureLook
import com.avi12.intellijsvelte.ui.style.text.ContentPiece
import java.awt.Color
import java.awt.Font
import java.awt.Graphics2D
import java.awt.geom.Rectangle2D

/** The pictures that stand among the letters of a text (`content: url(...)`). */
internal object Pictures {
  /** A picture is as large as it is; a gradient has no size, so it is a square of the text's size. */
  fun sizeOf(
    picture: ContentPiece.Picture,
    font: Font
  ): NaturalSize {
    val square = font.size2D.toDouble()
    return painter(Color.BLACK).naturalSize(picture.image, density = 1.0) ?: NaturalSize(square, square)
  }

  /** Draws the picture of a piece on the baseline, nothing for letters. */
  fun paint(
    g: Graphics2D,
    piece: PlacedPiece,
    baseline: Double,
    color: Color
  ) {
    val picture = piece.look.picture ?: return
    val size = sizeOf(picture, piece.look.font)
    val top = baseline - piece.look.raise - size.height
    painter(color).draw(g, picture.image, Rectangle2D.Double(piece.left, top, size.width, size.height))
  }

  private fun painter(color: Color) = PicturePainter(PictureLook(), color.rgb)
}
