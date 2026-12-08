package com.avi12.intellijsvelte.ui.widgets.canvas

import com.avi12.intellijsvelte.ui.widgets.canvas.surface.FrameLocation
import com.avi12.intellijsvelte.ui.widgets.canvas.surface.FramePicture
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotSame
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import java.io.EOFException
import java.nio.file.Files

class FramePictureTest {
  @Test
  fun `reads the half it is told as ARGB and leaves the shown picture untouched`() {
    val file = Files.createTempFile("frame", ".bgra")
    val blue = byteArrayOf(-1, 0, 0, -1)
    val red = byteArrayOf(0, 0, -1, -1)
    Files.write(file, blue + red)
    val frames = FramePicture()

    val first = frames.read(FrameLocation(file, 1, 1, 0, true))
    val second = frames.read(FrameLocation(file, 1, 1, 1, true))

    assertEquals(0xff0000ff.toInt(), first.getRGB(0, 0))
    assertEquals(0xffff0000.toInt(), second.getRGB(0, 0))
    assertNotSame(first, second)
    Files.delete(file)
  }

  @Test
  fun `refuses a file shorter than its frame`() {
    val file = Files.createTempFile("frame", ".bgra")
    assertThrows(EOFException::class.java) { FramePicture().read(FrameLocation(file, 2, 2, 0, false)) }
    Files.delete(file)
  }
}
