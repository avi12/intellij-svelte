package com.avi12.intellijsvelte.vcs.requests

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.vcs.ProjectLevelVcsManager
import com.intellij.openapi.vcs.VcsException
import com.intellij.vcsUtil.VcsUtil
import java.util.concurrent.CompletableFuture
import java.util.concurrent.ConcurrentHashMap

/** The files as of the last commit, asked once each until the repository is read again. */
internal class BaseContents(
  private val project: Project,
  private val requests: VcsRequests
) {
  private val answers = ConcurrentHashMap<String, CompletableFuture<JsonValue>>()

  fun clear() = answers.clear()

  /** The content before, or null for a file not tracked; on the UI thread only one that has already arrived. */
  fun of(path: String): String? {
    val answer = answers.computeIfAbsent(path, ::request)
    val isOnUiThread = ApplicationManager.getApplication().isDispatchThread
    val isPending = isOnUiThread && !answer.isDone
    if (isPending) {
      return null
    }
    return try {
      requests.await(answer, VcsTimeout.READ).member(Field.CONTENT).stringOrNull()
    } catch (failure: VcsException) {
      answers.remove(path, answer)
      throw failure
    }
  }

  private fun request(path: String): CompletableFuture<JsonValue> {
    val root = ProjectLevelVcsManager.getInstance(project).getVcsRootFor(VcsUtil.getFilePath(path, false))
    return requests.send(
      MessageType.VCS_CONTENT_BEFORE,
      Field.ROOT to root?.path.orEmpty().toJson(),
      Field.PATH to path.toJson()
    )
  }
}
