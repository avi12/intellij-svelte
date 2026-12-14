package com.avi12.intellijsvelte.inlays.hints

import com.avi12.intellijsvelte.inlays.InlayItem
import com.avi12.intellijsvelte.inlays.InlayPlacement
import com.avi12.intellijsvelte.inlays.OpenTarget
import com.avi12.intellijsvelte.language.images.ImageSource
import com.intellij.codeInsight.hints.declarative.AboveLineIndentedPosition
import com.intellij.codeInsight.hints.declarative.EndOfLinePosition
import com.intellij.codeInsight.hints.declarative.InlineInlayPosition
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class HintsTest {
  @Test
  fun `a click target survives the text a hint carries, a path with colons included`() {
    val target = OpenTarget("C:/notes/a.md", 4)
    assertEquals(target, OpenTarget.ofPayload(target.payload))
    assertNull(OpenTarget.ofPayload("no line"))
    assertNull(OpenTarget.ofPayload("3:"))
  }

  @Test
  fun `each placement maps to the IDE's position at the hint's offset or line`() {
    val inline = positionOf(InlayPlacement.INLINE, 7, 1) as InlineInlayPosition
    assertEquals(7, inline.offset)
    assertFalse(inline.relatedToPrevious)
    assertEquals(1, (positionOf(InlayPlacement.LINE_END, 7, 1) as EndOfLinePosition).line)
    assertEquals(7, (positionOf(InlayPlacement.ABOVE, 7, 1) as AboveLineIndentedPosition).offset)
  }

  @Test
  fun `only text goes to the IDE's hints, a picture stays the host's own`() {
    val text = InlayItem(0, null, 16f, 16f, null, null, text = "4px")
    val picture = InlayItem(0, ImageSource.Svg("<svg/>"), 16f, 16f, null, null)
    assertTrue(isTextHint(text))
    assertFalse(isTextHint(picture))
  }
}
