package com.avi12.intellijsvelte.structure

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.providers.ProviderChanges
import com.intellij.codeInsight.breadcrumbs.FileBreadcrumbsCollector
import com.intellij.openapi.Disposable
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Document
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.editor.ScrollType
import com.intellij.openapi.editor.event.DocumentEvent
import com.intellij.openapi.editor.event.DocumentListener
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.TextRange
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.ui.components.breadcrumbs.Crumb
import com.intellij.xml.breadcrumbs.NavigatableCrumb
import javax.swing.Icon

/** The breadcrumbs of a file a structure provider covers: the parts of its outline the caret is in. */
class HostBreadcrumbsCollector(
  private val project: Project
) : FileBreadcrumbsCollector(),
  HostExtension {
  override fun handlesFile(virtualFile: VirtualFile): Boolean =
    LanguageKind.STRUCTURE.covering(project, virtualFile.path).isNotEmpty()

  override fun watchForChanges(
    file: VirtualFile,
    editor: Editor,
    disposable: Disposable,
    changesHandler: Runnable
  ) {
    editor.document.addDocumentListener(
      object : DocumentListener {
        override fun documentChanged(event: DocumentEvent) = changesHandler.run()
      },
      disposable
    )
    project.service<ProviderChanges>().listen(disposable) { changesHandler.run() }
  }

  override fun computeCrumbs(
    virtualFile: VirtualFile,
    document: Document,
    offset: Int,
    forcedShown: Boolean?
  ): Iterable<Crumb> {
    val outline = project.service<DocumentOutlines>().of(virtualFile, document)
    return SymbolNode.pathTo(outline, offset).map { SymbolCrumb(it, document.textLength) }
  }
}

private class SymbolCrumb(
  private val node: SymbolNode,
  private val textLength: Int
) : NavigatableCrumb {
  override fun getText(): String = node.name

  override fun getTooltip(): String? = node.detail

  override fun getIcon(): Icon? = node.icon?.let(IconResolver::fromWire)

  override fun getHighlightRange(): TextRange = TextRange(node.start, node.end.coerceAtMost(textLength))

  override fun getAnchorOffset(): Int = node.nameStart

  override fun navigate(
    editor: Editor,
    withSelection: Boolean
  ) {
    editor.caretModel.moveToOffset(node.nameStart)
    if (withSelection) {
      val range = highlightRange
      editor.selectionModel.setSelection(range.startOffset, range.endOffset)
    }
    editor.scrollingModel.scrollToCaret(ScrollType.MAKE_VISIBLE)
  }
}
