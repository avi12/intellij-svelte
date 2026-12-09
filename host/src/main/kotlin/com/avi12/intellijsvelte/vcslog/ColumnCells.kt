package com.avi12.intellijsvelte.vcslog

import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.LanguageKind
import com.avi12.intellijsvelte.language.documents.NodeQuery
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.project.Project
import com.intellij.vcs.log.VcsCommitMetadata
import java.util.concurrent.TimeUnit

private const val ANSWER_TIMEOUT_SECONDS = 30L

private fun VcsCommitMetadata.toRequest() =
  jsonObject(
    Field.HASH to id.asString().toJson(),
    Field.ROOT to root.path.toJson(),
    Field.AUTHOR to author.name.toJson(),
    Field.EMAIL to author.email.toJson(),
    Field.SUBJECT to subject.toJson(),
    Field.TIME to JsonNumber(commitTime.toDouble())
  )

/**
 * The cells of one column: those asked while a table paints go to the app together, once, and [onAnswer] repaints.
 * A refresh of the providers forgets them. On the UI thread only.
 */
internal class ColumnCells(
  private val provider: String,
  private val onAnswer: () -> Unit
) {
  private val values = HashMap<String, String>()
  private val waiting = LinkedHashMap<String, VcsCommitMetadata>()
  private val asked = HashSet<String>()
  private var generation = 0

  fun of(
    project: Project,
    commit: VcsCommitMetadata
  ): String {
    forgetRefreshed()
    val hash = commit.id.asString()
    values[hash]?.let { return it }
    val isNew = hash !in asked
    if (isNew) {
      val isFirst = waiting.isEmpty()
      asked.add(hash)
      waiting[hash] = commit
      if (isFirst) {
        ApplicationManager.getApplication().invokeLater({ ask(project) }, project.disposed)
      }
    }
    return ""
  }

  private fun forgetRefreshed() {
    val current = LanguageKind.COLUMN.refreshes
    val isCurrent = current == generation
    if (isCurrent) {
      return
    }
    generation = current
    values.clear()
    waiting.clear()
    asked.clear()
  }

  private fun ask(project: Project) {
    val commits = waiting.values.toList()
    waiting.clear()
    val request =
      jsonObject(
        Field.PROVIDER to provider.toJson(),
        Field.COMMITS to JsonArray(commits.map { it.toRequest() })
      )
    val askedIn = generation
    NodeQuery
      .request(project, MessageType.LOG_COLUMN_VALUES, request)
      .orTimeout(ANSWER_TIMEOUT_SECONDS, TimeUnit.SECONDS)
      .whenComplete { answer, _ ->
        ApplicationManager.getApplication().invokeLater({
          val isCurrent = askedIn == generation
          if (isCurrent) {
            val cells = answer?.itemsOrEmpty().orEmpty()
            commits.forEachIndexed { index, commit ->
              values[commit.id.asString()] = cells.getOrNull(index)?.stringOrNull().orEmpty()
            }
            onAnswer()
          }
        }, project.disposed)
      }
  }
}
