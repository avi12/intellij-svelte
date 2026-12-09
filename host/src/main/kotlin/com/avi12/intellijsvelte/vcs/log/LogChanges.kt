package com.avi12.intellijsvelte.vcs.log

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.vcs.history.HostRevision
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.vcs.changes.Change
import com.intellij.openapi.vcs.changes.ContentRevision
import com.intellij.openapi.vcs.changes.SimpleContentRevision
import com.intellij.vcsUtil.VcsUtil

/** The files a commit changed, as the app answered them. */
internal fun logChangesOf(
  commit: LogCommit,
  answer: JsonValue
): List<Change> {
  val parent = commit.parents.firstOrNull() ?: commit.id
  return answer.member(Field.CHANGES).itemsOrEmpty().mapNotNull { file ->
    val path = file.member(Field.PATH).stringOrNull() ?: return@mapNotNull null
    val previous = file.member(Field.PREVIOUS_PATH).stringOrNull() ?: path
    val before = revisionOf(previous, file.member(Field.BEFORE).stringOrNull(), parent)
    val after = revisionOf(path, file.member(Field.AFTER).stringOrNull(), commit.id)
    val isEmpty = before == null && after == null
    if (isEmpty) {
      null
    } else {
      Change(before, after)
    }
  }
}

private fun revisionOf(
  path: String,
  content: String?,
  revision: String
): ContentRevision? =
  content?.let { SimpleContentRevision(it, VcsUtil.getFilePath(path, false), HostRevision(revision).asString()) }
