package com.avi12.intellijsvelte.gutter.text

import com.avi12.intellijsvelte.decorations.colorOf
import com.avi12.intellijsvelte.gutter.lineSpot
import com.avi12.intellijsvelte.gutter.menuActions
import com.avi12.intellijsvelte.gutter.sendGutterClick
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.stringOrNull
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.EditorGutterAction
import com.intellij.openapi.editor.TextAnnotationGutterProvider
import com.intellij.openapi.editor.colors.ColorKey
import com.intellij.openapi.editor.colors.EditorFontType
import com.intellij.openapi.project.Project
import java.awt.Color
import java.awt.Cursor

/** One line of a column with its colours worked out once, as it arrived, never while the gutter paints. */
private class DrawnLine(
  val line: GutterTextLine,
  val color: ColorKey?,
  val background: Color?
)

/** The name of the colour key of a text colour the app spelled; the same spelling is the same key. */
private const val COLOR_KEY_PREFIX = "intellij-svelte.gutterText."

private fun colorKeyOf(value: JsonValue): ColorKey? {
  val spelled = value.stringOrNull() ?: return null
  val color = colorOf(value) ?: return null
  return ColorKey.createColorKey(COLOR_KEY_PREFIX + spelled, color)
}

/**
 * The column of one gutter text provider in one editor: the editor asks it for each visible line as it paints, so
 * it only reads what [update] last gave it. A click on a line with an `onClick` runs it in the app; a right click
 * lists the line's menu.
 */
internal class HostGutterText(
  private val project: Project,
  private val owner: Editor,
  val provider: String,
  private val path: String,
  private val onClosed: () -> Unit
) : TextAnnotationGutterProvider,
  EditorGutterAction {
  @Volatile private var lines: Map<Int, DrawnLine> = emptyMap()

  /** Whether the column was closed by this plugin rather than by the user. */
  @Volatile var isClosingItself: Boolean = false

  /** Takes the column's lines as the app answered. UI thread. */
  fun update(answer: List<GutterTextLine>) {
    lines = answer.associate { it.line to DrawnLine(it, colorKeyOf(it.color), colorOf(it.background)) }
  }

  override fun getLineText(
    line: Int,
    editor: Editor?
  ): String? = lines[line]?.line?.text

  override fun getToolTip(
    line: Int,
    editor: Editor?
  ): String? = lines[line]?.line?.tooltip

  override fun getStyle(
    line: Int,
    editor: Editor?
  ): EditorFontType {
    val drawn = lines[line]?.line ?: return EditorFontType.PLAIN
    return when {
      drawn.isBold && drawn.isItalic -> EditorFontType.BOLD_ITALIC
      drawn.isBold -> EditorFontType.BOLD
      drawn.isItalic -> EditorFontType.ITALIC
      else -> EditorFontType.PLAIN
    }
  }

  override fun getColor(
    line: Int,
    editor: Editor?
  ): ColorKey? = lines[line]?.color

  override fun getBgColor(
    line: Int,
    editor: Editor?
  ): Color? = lines[line]?.background

  override fun getPopupActions(
    line: Int,
    editor: Editor?
  ): List<AnAction> {
    val drawn = lines[line]?.line ?: return emptyList()
    return menuActions(drawn.menu) { sendGutterClick(project, it, lineSpot(owner.document, path, line)) }
  }

  override fun gutterClosed() {
    if (!isClosingItself) {
      onClosed()
    }
  }

  override fun doAction(line: Int) {
    val clickId = lines[line]?.line?.clickId ?: return
    sendGutterClick(project, clickId, lineSpot(owner.document, path, line))
  }

  override fun getCursor(line: Int): Cursor {
    val isClickable = lines[line]?.line?.clickId != null
    val cursor =
      if (isClickable) {
        Cursor.HAND_CURSOR
      } else {
        Cursor.DEFAULT_CURSOR
      }
    return Cursor.getPredefinedCursor(cursor)
  }
}
