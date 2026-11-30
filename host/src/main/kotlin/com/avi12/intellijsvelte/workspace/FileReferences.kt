package com.avi12.intellijsvelte.workspace

import com.intellij.openapi.application.smartReadAction
import com.intellij.openapi.progress.ProgressManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFileSystemItem
import com.intellij.psi.PsiManager
import com.intellij.psi.PsiPolyVariantReference
import com.intellij.psi.PsiRecursiveElementWalkingVisitor
import com.intellij.psi.PsiReference
import kotlinx.coroutines.withTimeoutOrNull

private const val TIMEOUT_MILLISECONDS = 5_000L

private fun targetsOf(reference: PsiReference): List<PsiElement> =
  (reference as? PsiPolyVariantReference)?.multiResolve(false)?.mapNotNull { it.element }
    ?: listOfNotNull(reference.resolve())

private fun fileOf(target: PsiElement): VirtualFile? {
  val file = (target as? PsiFileSystemItem)?.virtualFile ?: target.containingFile?.virtualFile
  return file?.takeIf { it.isInLocalFileSystem && !it.isDirectory }
}

/** Walks every tree of the file (a template has several) and resolves what each element refers to. Needs read access. */
private fun referencedPaths(
  project: Project,
  file: VirtualFile
): List<String> {
  val psiFile = PsiManager.getInstance(project).findFile(file) ?: return emptyList()
  val paths = LinkedHashSet<String>()
  val visitor =
    object : PsiRecursiveElementWalkingVisitor() {
      override fun visitElement(element: PsiElement) {
        ProgressManager.checkCanceled()
        element.references
          .flatMap(::targetsOf)
          .mapNotNull(::fileOf)
          .filter { it != file }
          .forEach { paths += it.path }
        super.visitElement(element)
      }
    }
  psiFile.viewProvider.allFiles.forEach { it.accept(visitor) }
  return paths.toList()
}

/**
 * The files a file refers to, as the IDE's code insight resolves them. It waits for indexing in a read action a
 * write can interrupt, so typing is never held up; when indexing or resolving takes too long the answer is empty.
 */
internal suspend fun resolveReferences(
  project: Project,
  path: String
): List<String> {
  val file = LocalFileSystem.getInstance().refreshAndFindFileByPath(path) ?: error("No such file: $path")
  return withTimeoutOrNull(TIMEOUT_MILLISECONDS) { smartReadAction(project) { referencedPaths(project, file) } }
    .orEmpty()
}
