package com.avi12.intellijsvelte.inlays.hints

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.inlays.InlayItem
import com.avi12.intellijsvelte.inlays.InlayPlacement
import com.intellij.codeInsight.hints.declarative.AboveLineIndentedPosition
import com.intellij.codeInsight.hints.declarative.EndOfLinePosition
import com.intellij.codeInsight.hints.declarative.HintFormat
import com.intellij.codeInsight.hints.declarative.InlayActionData
import com.intellij.codeInsight.hints.declarative.InlayHintsCollector
import com.intellij.codeInsight.hints.declarative.InlayHintsProvider
import com.intellij.codeInsight.hints.declarative.InlayPosition
import com.intellij.codeInsight.hints.declarative.InlayTreeSink
import com.intellij.codeInsight.hints.declarative.InlineInlayPosition
import com.intellij.codeInsight.hints.declarative.OwnBypassCollector
import com.intellij.codeInsight.hints.declarative.StringInlayActionPayload
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.Editor
import com.intellij.psi.PsiFile

/**
 * The plugin's text hints as the IDE's own declarative inlay hints, so Settings | Editor | Inlay Hints lists them
 * under the plugin's name and a hint's menu turns them off. The hints are the inlays providers' latest answers,
 * which [TextHints] keeps; the pass only reads them and never waits for the app.
 */
class HostHintsProvider :
  InlayHintsProvider,
  HostExtension {
  override fun createCollector(
    file: PsiFile,
    editor: Editor
  ): InlayHintsCollector = HintsCollector(editor.document)
}

private class HintsCollector(
  private val document: Document
) : OwnBypassCollector {
  override fun collectHintsForFile(
    file: PsiFile,
    sink: InlayTreeSink
  ) {
    // A file of several roots (a template language) is collected once, from its base language's root
    val viewProvider = file.viewProvider
    val isBaseRoot = viewProvider.getPsi(viewProvider.baseLanguage) == file
    if (!isBaseRoot) {
      return
    }
    TextHints.of(document).forEach { (offset, item) ->
      val text = item.text ?: return@forEach
      val action = item.onClickOpen?.let { InlayActionData(StringInlayActionPayload(it.payload), HintClicks.handlerId) }
      val position = positionOf(item.placement, offset, document.getLineNumber(offset))
      sink.addPresentation(position, null, item.tooltip, HintFormat.default) {
        text(text, action)
      }
    }
  }
}

/** Where the IDE draws a hint of [placement] whose place is now at [offset], on [line]. */
internal fun positionOf(
  placement: InlayPlacement,
  offset: Int,
  line: Int
): InlayPosition =
  when (placement) {
    InlayPlacement.INLINE -> InlineInlayPosition(offset, false)
    InlayPlacement.LINE_END -> EndOfLinePosition(line)
    InlayPlacement.ABOVE -> AboveLineIndentedPosition(offset)
  }

/** Whether the app's answer [item] is a text hint, which the IDE's hints pass draws, rather than a picture. */
internal fun isTextHint(item: InlayItem): Boolean = item.image == null && item.color == null && item.text != null
