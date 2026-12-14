package com.avi12.intellijsvelte.run.anything

import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.language.providers.ProviderSpec
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.project.Project

/** What the `<name>.run-anything.ts` providers answer for the text typed into Run Anything. */
internal object RunAnythingAnswers {
  private const val TIMEOUT_MS = 1000L

  /** The command [text] names, for the first provider whose prefix it starts with. */
  fun matching(
    project: Project,
    text: String
  ): RunAnythingCommand? =
    LanguageKind.RUN_ANYTHING.active(project).map(::prefixOf).firstNotNullOfOrNull { prefix ->
      prefix.restOf(text)?.let { RunAnythingCommand(prefix.provider, prefix.prefix, it) }
    }

  /**
   * The commands to list for [text]: each provider's suggestions after its prefix (waited for a moment off the UI
   * thread), or its bare prefix while that is being typed.
   */
  fun listed(
    project: Project,
    text: String
  ): List<RunAnythingCommand> =
    LanguageKind.RUN_ANYTHING.active(project).flatMap { spec ->
      val prefix = prefixOf(spec)
      val rest = prefix.restOf(text)
      when {
        rest != null -> suggestions(project, spec, prefix, rest)
        prefix.isBeingTyped(text) -> listOf(RunAnythingCommand(prefix.provider, prefix.prefix, ""))
        else -> emptyList()
      }
    }

  /** Runs the command in the app; never waits. */
  fun run(
    project: Project,
    command: RunAnythingCommand
  ) {
    NodeQuery.request(
      project,
      MessageType.RUN_ANYTHING_RUN,
      jsonObject(Field.PROVIDER to command.provider.toJson(), Field.COMMAND to command.command.toJson())
    )
  }

  /** The heading of the commands: the first provider's title. */
  fun title(): String? =
    LanguageKind.RUN_ANYTHING.providers.firstNotNullOfOrNull { it.settings.member(Field.TITLE).stringOrNull() }

  /** The first provider's prefix, for the help list. */
  fun firstPrefix(): String? =
    LanguageKind.RUN_ANYTHING.providers
      .firstOrNull()
      ?.let { prefixOf(it).prefix }

  private fun prefixOf(spec: ProviderSpec) =
    RunAnythingPrefix(spec.provider, spec.settings.member(Field.PREFIX).stringOrNull() ?: spec.provider)

  private fun suggestions(
    project: Project,
    spec: ProviderSpec,
    prefix: RunAnythingPrefix,
    rest: String
  ): List<RunAnythingCommand> {
    val canSuggest = spec.settings.member(Field.CAN_SUGGEST).booleanOrNull() == true
    if (!canSuggest) {
      return listOf(RunAnythingCommand(prefix.provider, prefix.prefix, rest))
    }
    val answer =
      NodeQuery.request(
        project,
        MessageType.RUN_ANYTHING_SUGGEST,
        jsonObject(Field.PROVIDER to spec.provider.toJson(), Field.TEXT to rest.toJson())
      )
    val isOnUiThread = ApplicationManager.getApplication().isDispatchThread
    val arrived = NodeQuery.arrived(answer, isOnUiThread, TIMEOUT_MS) ?: return emptyList()
    return RunAnythingCommand.parseAll(arrived, prefix)
  }
}
