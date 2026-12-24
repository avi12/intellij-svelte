package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import com.intellij.util.ui.JBUI
import java.awt.Font
import java.awt.font.TextAttribute

/** `text-decoration` and `letter-spacing`, which Swing keeps in the font itself. */
internal object FontAttributes {
  fun apply(
    font: Font,
    appearance: Appearance,
    own: Map<TextAttribute, Any> = emptyMap()
  ): Font {
    val attributes = HashMap(own)
    val isUnderlined = appearance.isUnderlined == true
    if (isUnderlined) {
      attributes[TextAttribute.UNDERLINE] = TextAttribute.UNDERLINE_ON
    }
    val isStruckThrough = appearance.isStruckThrough == true
    if (isStruckThrough) {
      attributes[TextAttribute.STRIKETHROUGH] = TextAttribute.STRIKETHROUGH_ON
    }
    // Swing counts tracking in ems of the font, CSS in pixels
    val spacing = appearance.letterSpacing?.on(LengthBasis(font.size2D.toDouble(), JBUI.pixScale(1f).toDouble()))
    spacing?.let { attributes[TextAttribute.TRACKING] = (it / font.size2D).toFloat() }
    if (attributes.isEmpty()) {
      return font
    }
    return font.deriveFont(attributes)
  }
}
