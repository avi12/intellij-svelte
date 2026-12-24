package com.avi12.intellijsvelte.ui.widgets.overlay

import com.intellij.openapi.Disposable
import com.intellij.openapi.ui.Painter
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.wm.IdeGlassPane
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Component
import java.awt.image.BufferedImage
import java.lang.reflect.Proxy
import javax.swing.JPanel
import javax.swing.JRootPane

private const val SIDE = 20
private const val HALF_BLACK = 0x80000000.toInt()
private const val RED = 0xFFFF0000.toInt()

private fun unused(): IdeGlassPane =
  Proxy.newProxyInstance(
    IdeGlassPane::class.java.classLoader,
    arrayOf(IdeGlassPane::class.java)
  ) { _, _, _ -> null } as IdeGlassPane

/** A glass pane that only keeps its painters. */
private class KeptPainters :
  JPanel(),
  IdeGlassPane by unused() {
  val painters = mutableListOf<Painter>()

  override fun addPainter(
    component: Component?,
    painter: Painter,
    parent: Disposable
  ) {
    painters += painter
    Disposer.register(parent) { painters -= painter }
  }
}

class WindowBackdropTest {
  private val glass = KeptPainters()
  private val root =
    JRootPane().apply {
      glassPane = glass
      setSize(SIDE, SIDE)
      layeredPane.setSize(SIDE, SIDE)
    }
  private val owner = JPanel().also { root.layeredPane.add(it) }
  private val content =
    JPanel().also {
      root.layeredPane.add(it)
      it.setBounds(0, 0, SIDE / 2, SIDE)
    }

  @Test
  fun `a backdrop is laid only while its dialog is open and has a color`() {
    val backdrop = WindowBackdrop(owner)
    backdrop.isOpen = true
    assertTrue(glass.painters.isEmpty())
    backdrop.color = HALF_BLACK
    assertEquals(1, glass.painters.size)
    backdrop.color = RED
    assertEquals(1, glass.painters.size)
    backdrop.isOpen = false
    assertTrue(glass.painters.isEmpty())
  }

  @Test
  fun `it covers the window but for a popup in the same window`() {
    val backdrop = WindowBackdrop(owner) { content }
    backdrop.color = RED
    backdrop.isOpen = true
    val image = BufferedImage(SIDE, SIDE, BufferedImage.TYPE_INT_ARGB)
    val pen = image.createGraphics()
    glass.painters.single().paint(root.layeredPane, pen)
    pen.dispose()
    assertEquals(0, image.getRGB(1, 1))
    assertEquals(RED, image.getRGB(SIDE - 1, SIDE - 1))
  }
}
