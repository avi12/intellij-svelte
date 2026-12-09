package com.avi12.intellijsvelte.vcs.requests

import com.avi12.intellijsvelte.json.JsonValue
import com.intellij.openapi.project.Project
import com.intellij.openapi.vcs.ProjectLevelVcsManager
import com.intellij.openapi.vcs.changes.Change

/** A change of the Commit window as `commit` and `rollback` of the app read it. */
internal fun changeRequestOf(
  project: Project,
  change: Change
): JsonValue? {
  val before = change.beforeRevision?.file
  val after = change.afterRevision?.file
  val file = after ?: before ?: return null
  val root = ProjectLevelVcsManager.getInstance(project).getVcsRootFor(file) ?: return null
  val status = FileChangeStatus.between(before?.path, after?.path)
  val previousPath = before?.path.takeIf { status == FileChangeStatus.MOVED }
  return FileChange(file.path, status, previousPath).toRequest(root.path)
}
