package com.avi12.intellijsvelte.livetemplates

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.codeInsight.template.Expression
import com.intellij.codeInsight.template.ExpressionContext
import com.intellij.codeInsight.template.Macro
import com.intellij.codeInsight.template.Result
import com.intellij.codeInsight.template.TextResult
import com.intellij.openapi.fileEditor.FileDocumentManager
import com.intellij.openapi.project.Project
import java.util.concurrent.ExecutionException
import java.util.concurrent.TimeUnit
import java.util.concurrent.TimeoutException

private const val UI_WAIT_MS = 500L

/** The entrypoint that declares the function [name], and the signature it gives. */
private fun declarationOf(name: String): Pair<ProviderSpec, String>? =
  LanguageKind.TEMPLATE_FUNCTIONS.providers.firstNotNullOfOrNull { spec ->
    spec.settings
      .member(Field.FUNCTIONS)
      .itemsOrEmpty()
      .firstOrNull { it.member(Field.NAME).stringOrNull() == name }
      ?.let { spec to (it.member(Field.SIGNATURE).stringOrNull() ?: name) }
  }

/** The platform calls this on the UI thread, where the wait is short and the app's answer needs no UI thread. */
private fun ask(
  project: Project,
  name: String,
  args: List<String>,
  path: String?
): String? {
  val (spec, _) = declarationOf(name) ?: return null
  val members =
    buildMap {
      put(Field.PROVIDER, spec.provider.toJson())
      put(Field.NAME, name.toJson())
      put(Field.ARGS, JsonArray(args.map { it.toJson() }))
      path?.let { put(Field.PATH, it.toJson()) }
    }
  val answer = NodeQuery.request(project, MessageType.TEMPLATE_FUNCTION, JsonObject(members))
  return try {
    answer.get(UI_WAIT_MS, TimeUnit.MILLISECONDS).stringOrNull()
  } catch (_: TimeoutException) {
    null
  } catch (_: ExecutionException) {
    null
  }
}

/** One function of a template functions entrypoint; the build writes a subclass per function. */
open class HostTemplateFunction(
  private val functionName: String
) : Macro(),
  HostExtension {
  override fun getName(): String = functionName

  override fun getPresentableName(): String = declarationOf(functionName)?.second ?: functionName

  override fun calculateResult(
    parameters: Array<out Expression>,
    context: ExpressionContext
  ): Result? {
    val project = context.project
    val arguments = parameters.map { it.calculateResult(context)?.toString().orEmpty() }
    val file = context.editor?.document?.let(FileDocumentManager.getInstance()::getFile)
    return ask(project, functionName, arguments, file?.path)?.let(::TextResult)
  }
}
