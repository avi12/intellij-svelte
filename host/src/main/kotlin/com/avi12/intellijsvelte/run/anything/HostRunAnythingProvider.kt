package com.avi12.intellijsvelte.run.anything

import com.avi12.intellijsvelte.extensions.HostExtension
import com.intellij.icons.AllIcons
import com.intellij.ide.actions.runAnything.RunAnythingUtil
import com.intellij.ide.actions.runAnything.activity.RunAnythingProviderBase
import com.intellij.ide.actions.runAnything.items.RunAnythingItem
import com.intellij.ide.actions.runAnything.items.RunAnythingItemBase
import com.intellij.openapi.actionSystem.DataContext
import javax.swing.Icon

/**
 * Run Anything for every `<name>.run-anything.ts`: text that starts with a provider's prefix is that provider's. The
 * suggestions are asked as the user types, off the UI thread and for a moment at most; the command runs in Node and
 * the IDE does not wait for it.
 */
class HostRunAnythingProvider :
  RunAnythingProviderBase<RunAnythingCommand>(),
  HostExtension {
  override fun findMatchingValue(
    dataContext: DataContext,
    pattern: String
  ): RunAnythingCommand? = RunAnythingAnswers.matching(RunAnythingUtil.fetchProject(dataContext), pattern)

  override fun getValues(
    dataContext: DataContext,
    pattern: String
  ): Collection<RunAnythingCommand> = RunAnythingAnswers.listed(RunAnythingUtil.fetchProject(dataContext), pattern)

  override fun execute(
    dataContext: DataContext,
    value: RunAnythingCommand
  ) = RunAnythingAnswers.run(RunAnythingUtil.fetchProject(dataContext), value)

  override fun getCommand(value: RunAnythingCommand): String = value.line

  override fun getIcon(value: RunAnythingCommand): Icon = AllIcons.Actions.Execute

  override fun getMainListItem(
    dataContext: DataContext,
    value: RunAnythingCommand
  ): RunAnythingItem =
    object : RunAnythingItemBase(value.line, getIcon(value)) {
      override fun getDescription(): String? = value.description
    }

  override fun getCompletionGroupTitle(): String? = RunAnythingAnswers.title()

  override fun getHelpCommand(): String? = RunAnythingAnswers.firstPrefix()

  override fun getHelpIcon(): Icon = AllIcons.Actions.Execute
}
