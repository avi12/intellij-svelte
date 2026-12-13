package com.avi12.intellijsvelte.media

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.awt.image.BufferedImage
import java.io.ByteArrayOutputStream
import javax.imageio.ImageIO

class RasterImagesTest {
  private fun encoded(format: String): ByteArray =
    ByteArrayOutputStream()
      .also { ImageIO.write(BufferedImage(2, 3, BufferedImage.TYPE_INT_RGB), format, it) }
      .toByteArray()

  @Test
  fun `a picture is read whatever its name was`() {
    val image = RasterImages.read(encoded("png"))
    assertNotNull(image)
    assertEquals(2, image?.width)
    assertEquals(MediaKind.JPEG, RasterImages.kindOf(encoded("jpg")))
    assertNotNull(RasterImages.read(encoded("jpg")))
  }

  @Test
  fun `a video or an svg is no raster`() {
    val webm = byteArrayOf(0x1a, 0x45, 0xdf.toByte(), 0xa3.toByte()) + "webm".toByteArray()
    assertNull(RasterImages.read(webm))
    assertNull(RasterImages.read("<svg xmlns=\"x\"/>".toByteArray()))
  }

  @Test
  fun `bytes no signature knows are left to the jvm`() {
    assertNull(RasterImages.kindOf("plain".toByteArray()))
    assertNull(RasterImages.read("plain".toByteArray()))
  }
}
