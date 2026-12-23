package com.avi12.intellijsvelte.workspace

import com.avi12.intellijsvelte.indexes.presence.ProjectIndex
import com.intellij.openapi.components.service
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
import kotlin.time.ComparableTimeMark
import kotlin.time.Duration.Companion.seconds
import kotlin.time.TimeSource

private val TIMEOUT = 5.seconds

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
  file: VirtualFile,
  deadline: ComparableTimeMark
): List<String> {
  val psiFile = PsiManager.getInstance(project).findFile(file) ?: return emptyList()
  val paths = LinkedHashSet<String>()
  val visitor =
    object : PsiRecursiveElementWalkingVisitor() {
      override fun visitElement(element: PsiElement) {
        ProgressManager.checkCanceled()
        if (deadline.hasPassedNow()) {
          stopWalking()
          return
        }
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
 * The files a file refers to, as the IDE's code insight resolves them; none when the project gets no index in time. It
 * walks the file in a read action a write can interrupt, so typing is never held up. The time limit is one the walk checks
 * itself: cancelling from outside would cut off a language service call a reference makes, which the IDE reports as the
 * plugin's error.
 */
internal suspend fun resolveReferences(
  project: Project,
  path: String
): List<String> {
  val file = LocalFileSystem.getInstance().refreshAndFindFileByPath(path) ?: error("No such file: $path")
  val index: ProjectIndex = project.service()
  val paths =
    index.readWithin(TIMEOUT) {
      // Set outside the read action, so the walks that writes restart share one limit
      val deadline = TimeSource.Monotonic.markNow() + TIMEOUT
      index.readNow { referencedPaths(project, file, deadline) }
    }
  return paths.orEmpty()
}
