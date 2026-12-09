package com.avi12.intellijsvelte.ui.tooltips

/** [text] as the markup Swing's tooltip wraps at [width] pixels, its own characters and line breaks kept. */
internal fun wrappedTooltip(
  text: String,
  width: Int
): String {
  val escaped =
    text
      .replace("&", "&amp;")
      .replace("<", "&lt;")
      .replace(">", "&gt;")
      .replace("\n", "<br>")
  return "<html><div width=\"$width\">$escaped</div></html>"
}
