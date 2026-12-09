package com.avi12.intellijsvelte.run

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.JsonWriter
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.FileGlob
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.documents.ProviderKey
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.execution.actions.ConfigurationContext
import com.intellij.execution.actions.LazyRunConfigurationProducer
import com.intellij.execution.configurations.ConfigurationFactory
import com.intellij.execution.configurations.RunConfiguration
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Ref
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.psi.PsiElement
import java.util.concurrent.ConcurrentHashMap

private const val ANSWER_TIMEOUT_MS = 1_000L
private const val REMEMBERED_ANSWERS = 64

/**
 * What the app offers for a file. A background question is asked every time, so an edited producer answers at once;
 * the UI thread, which must not wait, gets the last answer.
 */
@Service(Service.Level.PROJECT)
internal class RunProductions(
  private val project: Project
) {
  private val answers = ConcurrentHashMap<ProviderKey, JsonValue>()

  fun of(
    type: String,
    file: VirtualFile
  ): Production? {
    val patterns = configurationTypeOf(type).spec.filePatterns
    val isCovered = patterns.any { FileGlob.of(it).matches(file.name) }
    if (!isCovered) {
      return null
    }
    val key = ProviderKey(file.path, type)
    val answer =
      if (ApplicationManager.getApplication().isDispatchThread) {
        answers[key]
      } else {
        ask(type, file.path)?.also { remember(key, it) }
      }
    return answer?.let(Production::from)
  }

  private fun ask(
    type: String,
    path: String
  ): JsonValue? {
    val data =
      jsonObject(
        Field.TYPE to type.toJson(),
        Field.PATH to path.toJson(),
        Field.PROJECT_PATH to project.basePath.toJson()
      )
    val answer = askRunQuestion(project, MessageType.PRODUCE_RUN_CONFIGURATION, data)
    return NodeQuery.await(answer, ANSWER_TIMEOUT_MS)
  }

  private fun remember(
    key: ProviderKey,
    answer: JsonValue
  ) {
    val isFull = answers.size >= REMEMBERED_ANSWERS
    if (isFull) {
      answers.clear()
    }
    answers[key] = answer
  }
}

/** The producer of one type: the build writes a subclass per type with a `producer`, which only names it. */
open class HostRunProducer(
  private val type: String
) : LazyRunConfigurationProducer<RunConfiguration>() {
  override fun getConfigurationFactory(): ConfigurationFactory =
    configurationTypeOf(type).configurationFactories.single()

  override fun setupConfigurationFromContext(
    configuration: RunConfiguration,
    context: ConfigurationContext,
    sourceElement: Ref<PsiElement>
  ): Boolean {
    val target = configuration as? HostRunConfiguration ?: return false
    val production = productionFor(context) ?: return false
    target.storedOptions = JsonWriter.write(production.options)
    target.name = production.name
    return true
  }

  override fun isConfigurationFromContext(
    configuration: RunConfiguration,
    context: ConfigurationContext
  ): Boolean {
    val target = configuration as? HostRunConfiguration ?: return false
    val production = productionFor(context) ?: return false
    return target.storedOptions == JsonWriter.write(production.options)
  }

  private fun productionFor(context: ConfigurationContext): Production? {
    val file = context.location?.virtualFile ?: return null
    return context.project.service<RunProductions>().of(type, file)
  }
}
