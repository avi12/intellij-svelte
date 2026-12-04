package com.avi12.intellijsvelte.web.media

import java.awt.Dialog
import java.awt.Frame
import java.awt.GraphicsEnvironment
import java.awt.Rectangle
import java.awt.Robot
import java.awt.Window
import java.awt.image.BufferedImage
import java.io.ByteArrayOutputStream
import javax.imageio.ImageIO

private const val SCREEN_PREFIX = "screen:"
private const val WINDOW_PREFIX = "window:"

/** The `surface` of a source, as the web's `displaySurface` spells it. */
internal enum class Surface(
  val wire: String
) {
  MONITOR("monitor"),
  WINDOW("window")
}

/**
 * Something that can be shared. Screens come from AWT; windows are the IDE's own, since the JDK cannot list other
 * programs' windows.
 */
internal class DisplaySource(
  val id: String,
  val label: String,
  val surface: Surface,
  val bounds: Rectangle,
  val window: Window? = null
)

/** Every screen, then every window of the IDE that is showing. Call on the UI thread. */
internal fun displaySources(): List<DisplaySource> {
  val screens =
    GraphicsEnvironment.getLocalGraphicsEnvironment().screenDevices.mapIndexed { index, device ->
      val bounds = device.defaultConfiguration.bounds
      DisplaySource(SCREEN_PREFIX + device.iDstring, "Screen ${index + 1}", Surface.MONITOR, bounds)
    }
  val windows =
    Window.getWindows().mapNotNull { window ->
      val title = (window as? Frame)?.title ?: (window as? Dialog)?.title
      val isShareable = window.isShowing && !title.isNullOrBlank()
      if (!isShareable) {
        return@mapNotNull null
      }
      val id = WINDOW_PREFIX + System.identityHashCode(window)
      DisplaySource(id, title.orEmpty(), Surface.WINDOW, window.bounds, window)
    }
  return screens + windows
}

/** A screen is read from the system; a window paints itself, so what covers it is not captured. Call off the UI thread. */
internal fun captureScreen(bounds: Rectangle): BufferedImage = Robot().createScreenCapture(bounds)

/** Call on the UI thread. */
internal fun paintWindow(window: Window): BufferedImage {
  val image = BufferedImage(window.width, window.height, BufferedImage.TYPE_INT_RGB)
  val graphics = image.createGraphics()
  try {
    window.paintAll(graphics)
  } finally {
    graphics.dispose()
  }
  return image
}

internal fun encodePng(image: BufferedImage): ByteArray =
  ByteArrayOutputStream().also { ImageIO.write(image, "png", it) }.toByteArray()
