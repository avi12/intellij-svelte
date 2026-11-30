package com.avi12.intellijsvelte.actions

import com.avi12.intellijsvelte.gate.ProjectGateService
import com.intellij.openapi.actionSystem.AnAction
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.CommonDataKeys
import com.intellij.openapi.components.service

private fun factsOf(event: AnActionEvent): ActionFacts {
  val editor = event.getData(CommonDataKeys.EDITOR)?.takeUnless { it.isDisposed }
  val file = event.getData(CommonDataKeys.VIRTUAL_FILE)
  val files = event.getData(CommonDataKeys.VIRTUAL_FILE_ARRAY)?.toList() ?: listOfNotNull(file)
  return ActionFacts(
    hasEditor = editor != null,
    hasSelection = editor?.selectionModel?.hasSelection() ?: false,
    selectedFileCount = files.size,
    fileName = file?.name
  )
}

/**
 * Hides the action where the project gate or its `enabledWhen` says it does not belong, from what the event already
 * carries, so a menu never waits for the app. Call it after the app's own state is applied: this has the last word.
 */
internal fun hideWhenUnavailable(
  event: AnActionEvent,
  action: AnAction
) {
  val isInactive = event.project?.service<ProjectGateService>()?.isActive == false
  val rule = event.actionManager.getId(action)?.let { ActionRule.all[it] }
  val isOutOfPlace = rule != null && !rule.allows(factsOf(event))
  val isUnavailable = isInactive || isOutOfPlace
  if (isUnavailable) {
    event.presentation.isEnabledAndVisible = false
  }
}
