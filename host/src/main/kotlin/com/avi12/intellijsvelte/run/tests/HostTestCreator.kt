package com.avi12.intellijsvelte.run.tests

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.editor.Editor
import com.intellij.openapi.fileEditor.OpenFileDescriptor
import com.intellij.openapi.progress.ProgressManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.ThrowableComputable
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.openapi.vfs.VfsUtil
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiFile
import com.intellij.testIntegration.TestCreator

/**
 * Create New Test for the files of `<name>.tests.ts` whose provider has a `createTest`: the app is asked under a
 * modal progress the user can cancel, then the file is written in one undoable command (an existing one is left as
 * it is) and opened.
 */
class HostTestCreator :
  TestCreator,
  HostExtension {
  override fun isAvailable(
    project: Project,
    editor: Editor?,
    file: PsiFile?
  ): Boolean {
    val virtualFile = file?.originalFile?.virtualFile ?: return false
    return TestFileQuestions.covering(project, virtualFile, Field.CAN_CREATE_TEST).isNotEmpty()
  }

  override fun createTest(
    project: Project,
    editor: Editor?,
    file: PsiFile?
  ) {
    val subject = file?.originalFile?.virtualFile ?: return
    val created =
      ProgressManager.getInstance().runProcessWithProgressSynchronously(
        ThrowableComputable<CreatedTestFile?, RuntimeException> { TestFileQuestions.created(project, subject) },
        TITLE,
        true,
        project
      ) ?: return
    val existing = LocalFileSystem.getInstance().refreshAndFindFileByNioFile(created.path)
    val test = existing ?: write(project, created) ?: return
    OpenFileDescriptor(project, test).navigate(true)
  }

  private fun write(
    project: Project,
    created: CreatedTestFile
  ): VirtualFile? {
    val folder = created.path.parent ?: return null
    val name = created.path.fileName?.toString() ?: return null
    return WriteCommandAction.writeCommandAction(project).withName(TITLE).compute<VirtualFile?, RuntimeException> {
      val directory = VfsUtil.createDirectoryIfMissing(folder.toString()) ?: return@compute null
      val test = directory.createChildData(this, name)
      VfsUtil.saveText(test, created.text)
      test
    }
  }

  private companion object {
    const val TITLE = "Create Test"
  }
}
