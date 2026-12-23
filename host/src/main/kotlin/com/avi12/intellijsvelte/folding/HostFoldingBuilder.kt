package com.avi12.intellijsvelte.folding

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.documents.coveredFileOf
import com.intellij.lang.ASTNode
import com.intellij.lang.folding.FoldingBuilderEx
import com.intellij.lang.folding.FoldingDescriptor
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.util.TextRange
import com.intellij.psi.PsiElement

/**
 * The folding of the app's providers, for files of any language: the ranges are the app's, so each is anchored on
 * the file's node. The platform runs this off the UI thread, where it waits for the app; the quick pass as a file
 * opens may run on the UI thread and takes only what has arrived.
 */
class HostFoldingBuilder :
  FoldingBuilderEx(),
  HostExtension {
  override fun buildFoldRegions(
    root: PsiElement,
    document: Document,
    quick: Boolean
  ): Array<FoldingDescriptor> {
    val file = coveredFileOf(root) ?: return FoldingDescriptor.EMPTY_ARRAY
    val canWait = !quick && !ApplicationManager.getApplication().isDispatchThread
    return root.project
      .service<FoldingRanges>()
      .of(file, document, canWait)
      .filter { it.end <= root.textLength }
      .map {
        val range = TextRange(it.start, it.end)
        FoldingDescriptor(root.node, range, null, it.placeholder, it.isCollapsed, emptySet<Any>())
      }.toTypedArray()
  }

  override fun getPlaceholderText(node: ASTNode): String = FoldRange.DEFAULT_PLACEHOLDER

  override fun isCollapsedByDefault(node: ASTNode): Boolean = false
}
