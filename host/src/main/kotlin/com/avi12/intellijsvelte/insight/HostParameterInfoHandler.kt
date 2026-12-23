package com.avi12.intellijsvelte.insight

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.intellij.lang.parameterInfo.CreateParameterInfoContext
import com.intellij.lang.parameterInfo.ParameterInfoContext
import com.intellij.lang.parameterInfo.ParameterInfoHandler
import com.intellij.lang.parameterInfo.ParameterInfoUIContext
import com.intellij.lang.parameterInfo.UpdateParameterInfoContext
import com.intellij.openapi.application.ApplicationManager
import com.intellij.psi.PsiFile

/** A row of the popup: a signature, and where the arguments of its call begin. */
internal class ShownSignature(
  val signature: Signature,
  val start: Int
)

/**
 * Parameter info for the app's signature help providers, in files of any language. The popup belongs to the file:
 * the app, not a syntax tree, says whether the caret is still inside a call.
 */
class HostParameterInfoHandler :
  ParameterInfoHandler<PsiFile, Any>,
  HostExtension {
  override fun findElementForParameterInfo(context: CreateParameterInfoContext): PsiFile? {
    val help = (helpAt(context) as? Asked.Answered)?.help ?: return null
    context.itemsToShow = help.signatures.map { ShownSignature(it, help.start) }.toTypedArray()
    return context.file
  }

  override fun showParameterInfo(
    element: PsiFile,
    context: CreateParameterInfoContext
  ) {
    val shown = context.itemsToShow?.firstOrNull() as? ShownSignature ?: return
    context.showHint(element, shown.start, this)
  }

  override fun findElementForUpdatingParameterInfo(context: UpdateParameterInfoContext): PsiFile? {
    val asked = helpAt(context)
    val isOutsideCall = asked is Asked.Answered && asked.help == null
    return context.file.takeUnless { isOutsideCall }
  }

  override fun updateParameterInfo(
    parameterOwner: PsiFile,
    context: UpdateParameterInfoContext
  ) {
    val help = (helpAt(context) as? Asked.Answered)?.help ?: return
    context.setCurrentParameter(help.activeParameter)
  }

  override fun updateUI(
    p: Any?,
    context: ParameterInfoUIContext
  ) {
    val signature = (p as? ShownSignature)?.signature ?: return
    val bold = signature.highlight(context.currentParameterIndex)
    val start =
      if (bold.isEmpty()) {
        -1
      } else {
        bold.first
      }
    val end =
      if (bold.isEmpty()) {
        -1
      } else {
        bold.last + 1
      }
    context.setupUIComponentPresentation(
      signature.label,
      start,
      end,
      false,
      false,
      false,
      context.defaultParameterColor
    )
  }

  /** On the UI thread an answer that has not arrived is not "outside a call": the popup stays as it is. */
  private fun helpAt(context: ParameterInfoContext): Asked {
    val file = context.file.virtualFile ?: return Asked.Answered(null)
    val document = context.editor.document
    val offset = context.offset.coerceIn(0, document.textLength)
    val project = context.project
    val specs = LanguageKind.SIGNATURE_HELP.covering(project, file.path)
    if (specs.isEmpty()) {
      return Asked.Answered(null)
    }
    val snapshot = DocumentSnapshot.of(file, document)
    val answers = specs.map { NodeQuery.ask(project, LanguageKind.SIGNATURE_HELP, it, snapshot, offset) }
    val isOnUiThread = ApplicationManager.getApplication().isDispatchThread
    var isMissing = false
    for (answer in answers) {
      val value = NodeQuery.arrived(answer, isOnUiThread, TIMEOUT_MS)
      val isUnanswered = value == null
      isMissing = isMissing || isUnanswered
      val help = value?.let { SignatureHelp.parse(it, offset) }
      val hasHelp = help != null
      if (hasHelp) {
        return Asked.Answered(help)
      }
    }
    return if (isMissing) {
      Asked.Pending
    } else {
      Asked.Answered(null)
    }
  }

  private sealed interface Asked {
    data object Pending : Asked

    class Answered(
      val help: SignatureHelp?
    ) : Asked
  }

  private companion object {
    const val TIMEOUT_MS = 1000L
  }
}
