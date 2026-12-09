package com.avi12.intellijsvelte.structure

import com.avi12.intellijsvelte.cosmetics.IconResolver
import com.avi12.intellijsvelte.language.providers.ProviderChanges
import com.intellij.ide.projectView.PresentationData
import com.intellij.ide.structureView.StructureViewTreeElement
import com.intellij.ide.structureView.TextEditorBasedStructureViewModel
import com.intellij.ide.util.treeView.smartTree.TreeElement
import com.intellij.navigation.ItemPresentation
import com.intellij.openapi.components.service
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.psi.PsiDocumentManager
import com.intellij.psi.PsiFile

/** The outline of one file as the platform's structure view reads it; it is read again when the app's answers may differ. */
internal class HostStructureViewModel(
  private val file: PsiFile,
  editor: Editor?
) : TextEditorBasedStructureViewModel(editor, file) {
  init {
    file.project.service<ProviderChanges>().listen(this) { fireModelUpdate() }
  }

  override fun getRoot(): StructureViewTreeElement = FileElement(file)

  /** What follows the caret: the innermost part it is in. */
  override fun getCurrentEditorElement(): Any? {
    val caret = editor?.caretModel?.offset ?: return null
    return SymbolNode.pathTo(outlineOf(file), caret).lastOrNull()
  }
}

private fun outlineOf(file: PsiFile): List<SymbolNode> {
  val virtualFile = file.originalFile.virtualFile ?: return emptyList()
  val document = PsiDocumentManager.getInstance(file.project).getDocument(file) ?: return emptyList()
  return file.project.service<DocumentOutlines>().of(virtualFile, document)
}

private class FileElement(
  private val file: PsiFile
) : StructureViewTreeElement {
  override fun getValue(): Any = file

  override fun getPresentation(): ItemPresentation = PresentationData(file.name, null, file.getIcon(0), null)

  override fun getChildren(): Array<TreeElement> =
    outlineOf(file).map { SymbolElement(file, it) }.toTypedArray<TreeElement>()
}

private class SymbolElement(
  private val file: PsiFile,
  private val node: SymbolNode
) : StructureViewTreeElement {
  override fun getValue(): Any = node

  override fun getPresentation(): ItemPresentation =
    PresentationData(node.name, node.detail, node.icon?.let(IconResolver::fromWire), null)

  override fun getChildren(): Array<TreeElement> =
    node.children.map { SymbolElement(file, it) }.toTypedArray<TreeElement>()

  override fun navigate(requestFocus: Boolean) {
    val virtualFile = file.originalFile.virtualFile ?: return
    OpenFileDescriptor(file.project, virtualFile, node.nameStart).navigate(requestFocus)
  }

  override fun canNavigate(): Boolean = file.isValid

  override fun canNavigateToSource(): Boolean = canNavigate()
}
