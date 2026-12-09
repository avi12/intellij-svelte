package com.avi12.intellijsvelte.web.panels

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.web.windows.PanelsField
import com.avi12.intellijsvelte.wire.web.windows.SearchViewName
import com.intellij.find.FindManager
import com.intellij.find.findInProject.FindInProjectManager
import com.intellij.ide.actions.searcheverywhere.SearchEverywhereManager
import com.intellij.openapi.actionSystem.ActionPlaces
import com.intellij.openapi.actionSystem.ActionUiKind
import com.intellij.openapi.actionSystem.AnActionEvent
import com.intellij.openapi.actionSystem.Presentation
import com.intellij.openapi.actionSystem.impl.SimpleDataContext
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.project.Project

/** The platform's id of Search Everywhere's All tab; its constant is internal API. */
private const val ALL_TAB = "SearchEverywhereContributor.All"

/**
 * `chrome.search.query`: opens Search Everywhere or Find in Files with the text filled in. Find in Files is a modal
 * dialog, so both open after the answer rather than holding it.
 */
internal fun querySearch(
  project: Project,
  data: JsonValue
) {
  val text = data.requireString(Field.TEXT)
  val view = data.requireString(PanelsField.VIEW)
  val isFindInFiles = view == SearchViewName.FIND_IN_FILES.wireName
  val open = {
    if (isFindInFiles) {
      findInFiles(project, text)
    } else {
      searchEverywhere(project, text)
    }
  }
  ApplicationManager.getApplication().invokeLater(open, project.disposed)
}

private fun findInFiles(
  project: Project,
  text: String
) {
  val model = FindManager.getInstance(project).findInProjectModel.clone()
  model.stringToFind = text
  FindInProjectManager.getInstance(project).findInProject(SimpleDataContext.getProjectContext(project), model)
}

private fun searchEverywhere(
  project: Project,
  text: String
) {
  val manager = SearchEverywhereManager.getInstance(project)
  if (manager.isShown) {
    return
  }
  val context = SimpleDataContext.getProjectContext(project)
  val event = AnActionEvent.createEvent(context, Presentation(), ActionPlaces.UNKNOWN, ActionUiKind.NONE, null)
  manager.show(ALL_TAB, text, event)
}
