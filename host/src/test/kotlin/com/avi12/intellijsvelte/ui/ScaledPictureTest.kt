package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.language.images.ImageSource
import com.avi12.intellijsvelte.ui.widgets.ScaledPicture
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class ScaledPictureTest {
  private val picture =
    ScaledPicture().apply {
      source =
        ImageSource.Svg(
          """<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100"/></svg>"""
        )
    }

  @Test
  fun `a narrower width shrinks the picture and keeps its aspect ratio`() {
    val size = picture.fitted(100)
    assertEquals(100, size.width)
    assertEquals(50, size.height)
  }

  @Test
  fun `a wider width never enlarges the picture`() {
    val size = picture.fitted(10_000)
    assertEquals(picture.fitted(200).width, size.width)
  }

  @Test
  fun `a source that is no svg draws nothing and asks for no height`() {
    val broken = ScaledPicture().apply { source = ImageSource.Svg("not an svg") }
    assertEquals(0, broken.preferredSize.height)
  }
}
