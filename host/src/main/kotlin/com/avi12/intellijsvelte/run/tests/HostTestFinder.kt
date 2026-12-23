package com.avi12.intellijsvelte.run.tests

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.language.LanguageKind
import com.intellij.openapi.application.ReadAction
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiElement
import com.intellij.psi.PsiFile
import com.intellij.psi.PsiManager
import com.intellij.testIntegration.TestFinder
import java.nio.file.Path

/**
 * Navigate > Test and Test Subject for the files of `<name>.tests.ts`: the file is the unit, its tests and subjects
 * are the files the app names. The platform asks under a progress, where the app is waited for.
 */
class HostTestFinder :
  TestFinder,
  HostExtension {
  override fun findSourceElement(from: PsiElement): PsiElement? {
    val psiFile = from.containingFile ?: return null
    val file = psiFile.originalFile.virtualFile ?: return null
    val isCovered = LanguageKind.TESTS.covering(psiFile.project, file.path).isNotEmpty()
    return psiFile.takeIf { isCovered }
  }

  override fun isTest(element: PsiElement): Boolean {
    val psiFile = element.containingFile ?: return false
    val file = psiFile.originalFile.virtualFile ?: return false
    return TestFileQuestions.isTest(psiFile.project, file)
  }

  override fun findTestsForClass(element: PsiElement): Collection<PsiElement> = related(element, isTest = false)

  override fun findClassesForTest(element: PsiElement): Collection<PsiElement> = related(element, isTest = true)

  private fun related(
    element: PsiElement,
    isTest: Boolean
  ): Collection<PsiElement> {
    val project = element.project
    val file =
      ReadAction.computeBlocking<VirtualFile?, RuntimeException> { element.containingFile?.originalFile?.virtualFile }
        ?: return emptyList()
    val paths = TestFileQuestions.related(project, file, isTest)
    return ReadAction.computeBlocking<List<PsiElement>, RuntimeException> {
      paths.mapNotNull { psiFileOf(project, it) }
    }
  }

  private fun psiFileOf(
    project: Project,
    path: Path
  ): PsiFile? = LocalFileSystem.getInstance().findFileByNioFile(path)?.let(PsiManager.getInstance(project)::findFile)
}
