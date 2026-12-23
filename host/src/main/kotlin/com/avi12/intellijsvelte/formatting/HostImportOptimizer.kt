package com.avi12.intellijsvelte.formatting

import com.avi12.intellijsvelte.documents.languageIdOf
import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.coveredPath
import com.avi12.intellijsvelte.language.documents.DocumentSnapshot
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.application.options.CodeStyle
import com.intellij.lang.ImportOptimizer
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.command.WriteCommandAction
import com.intellij.openapi.project.Project
import com.intellij.psi.PsiDocumentManager
import com.intellij.psi.PsiFile
import java.util.concurrent.TimeUnit

private const val ANSWER_TIMEOUT_SECONDS = 20L
private const val COMMAND_NAME = "Optimize Imports"

/** Asks the app without holding the IDE, and makes its text a step of its own when the file was not edited since. */
private fun optimize(
  file: PsiFile,
  spec: ProviderSpec
) {
  val project: Project = file.project
  val virtualFile = file.virtualFile ?: return
  val document = PsiDocumentManager.getInstance(project).getDocument(file) ?: return
  val snapshot =
    DocumentSnapshot(virtualFile.path, languageIdOf(virtualFile), document.text, document.modificationStamp)
  val indent = CodeStyle.getIndentOptions(file)
  val margin = CodeStyle.getSettings(file).getRightMargin(file.language)
  val extras =
    mapOf(
      Field.TAB_WIDTH to indent.INDENT_SIZE.coerceAtLeast(1).toJson(),
      Field.USE_TABS to indent.USE_TAB_CHARACTER.toJson(),
      Field.PRINT_WIDTH to margin.coerceAtLeast(1).toJson(),
      Field.ACTION to FormatAction.IMPORTS.wireName.toJson()
    )
  NodeQuery
    .request(project, MessageType.FORMAT_DOCUMENT, snapshot.toRequest(spec.provider, null, extras))
    .orTimeout(ANSWER_TIMEOUT_SECONDS, TimeUnit.SECONDS)
    .whenComplete { answer, _ ->
      val text = answer?.stringOrNull()?.let(::withLineFeeds) ?: return@whenComplete
      ApplicationManager.getApplication().invokeLater({
        val isUnedited = document.text == snapshot.text
        val isApplicable = isUnedited && text != snapshot.text && document.isWritable
        if (isApplicable) {
          WriteCommandAction.runWriteCommandAction(project, COMMAND_NAME, null, { document.setText(text) })
        }
      }, project.disposed)
    }
}

/** Optimize Imports of a formatter entrypoint with `optimizeImports`. */
internal class HostImportOptimizer(
  private val spec: ProviderSpec
) : ImportOptimizer,
  HostExtension {
  override fun supports(file: PsiFile): Boolean = spec.covers(file.coveredPath)

  override fun processFile(file: PsiFile): Runnable =
    Runnable {
      ApplicationManager.getApplication().invokeLater({ optimize(file, spec) }, file.project.disposed)
    }
}
