package com.avi12.intellijsvelte.markers

import com.avi12.intellijsvelte.gutter.GutterAlignment
import com.avi12.intellijsvelte.gutter.GutterMark
import com.avi12.intellijsvelte.gutter.GutterPlace
import com.avi12.intellijsvelte.gutter.HostGutterIcon
import com.avi12.intellijsvelte.json.JsonString
import com.intellij.codeInsight.daemon.LineMarkerInfo
import com.intellij.openapi.editor.markup.GutterIconRenderer
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Segment
import com.intellij.openapi.util.TextRange
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import com.intellij.psi.SmartPsiElementPointer
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Component
import java.awt.Graphics
import java.lang.reflect.Proxy
import javax.swing.Icon

class HostLineMarkerInfoTest {
  private object Swatch : Icon {
    override fun paintIcon(
      component: Component?,
      graphics: Graphics?,
      x: Int,
      y: Int
    ) = Unit

    override fun getIconWidth() = SIZE

    override fun getIconHeight() = SIZE
  }

  private object Detached : SmartPsiElementPointer<PsiElement> {
    override fun getElement(): PsiElement? = null

    override fun getContainingFile(): PsiFile? = null

    override fun getProject(): Project =
      Proxy.newProxyInstance(javaClass.classLoader, arrayOf(Project::class.java)) { _, _, _ -> null } as Project

    override fun getVirtualFile(): VirtualFile? = null

    override fun getRange(): Segment? = null

    override fun getPsiRange(): Segment? = null
  }

  private class TestInfo :
    LineMarkerInfo<PsiElement>(
      Detached,
      0,
      TextRange(0, 1),
      Swatch,
      null,
      null,
      null,
      GutterIconRenderer.Alignment.LEFT
    )

  private fun drawn(tooltip: String) =
    HostGutterIcon(
      GutterMark(JsonString("swatch"), tooltip, null, GutterAlignment.RIGHT, null, null, emptyList()),
      Swatch,
      GutterPlace(null) { null }
    )

  @Test
  fun `hands the daemon the renderer type it casts every line marker's renderer to`() {
    val method =
      HostLineMarkerInfo::class.java.declaredMethods.single { it.name == "createGutterRenderer" && !it.isBridge }
    assertTrue(LineMarkerInfo.LineMarkerGutterIconRenderer::class.java.isAssignableFrom(method.returnType))
  }

  @Test
  fun `answers as the app's renderer, and equals another that draws the same mark`() {
    val renderer = HostLineMarkerRenderer(TestInfo(), drawn("Blue"))
    assertEquals(Swatch, renderer.icon)
    assertEquals("Blue", renderer.tooltipText)
    assertEquals("Blue", renderer.accessibleName)
    assertEquals(GutterIconRenderer.Alignment.RIGHT, renderer.alignment)
    assertEquals(renderer, HostLineMarkerRenderer(TestInfo(), drawn("Blue")))
    assertNotEquals(renderer, HostLineMarkerRenderer(TestInfo(), drawn("Red")))
  }

  private companion object {
    const val SIZE = 12
  }
}
