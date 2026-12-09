package com.avi12.intellijsvelte.vcs.log

import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.vcs.log.Hash
import com.intellij.vcs.log.TimedVcsCommit
import com.intellij.vcs.log.VcsCommitMetadata
import com.intellij.vcs.log.VcsLogObjectsFactory
import com.intellij.vcs.log.VcsRef
import com.intellij.vcs.log.VcsUser

/** The platform's objects of the app's commits. */
internal class LogObjects(
  private val project: Project
) {
  private val factory get() = project.service<VcsLogObjectsFactory>()

  fun hashOf(id: String): Hash = factory.createHash(hashTextOf(id))

  fun authorOf(commit: LogCommit): VcsUser = factory.createUser(commit.author, commit.email)

  fun timedCommitOf(commit: LogCommit): TimedVcsCommit =
    factory.createTimedCommit(hashOf(commit.id), commit.parents.map(::hashOf), commit.time)

  fun refsOf(
    root: VirtualFile,
    commits: Collection<LogCommit>
  ): Set<VcsRef> =
    commits
      .flatMap { commit ->
        commit.refs.map { factory.createRef(hashOf(commit.id), it.name, HostRefType(it.kind), root) }
      }.toSet()

  fun metadataOf(
    root: VirtualFile,
    commit: LogCommit
  ): VcsCommitMetadata =
    factory.createCommitMetadata(
      hashOf(commit.id),
      commit.parents.map(::hashOf),
      commit.time,
      root,
      commit.subject,
      commit.author,
      commit.email,
      commit.message,
      commit.author,
      commit.email,
      commit.time
    )
}
