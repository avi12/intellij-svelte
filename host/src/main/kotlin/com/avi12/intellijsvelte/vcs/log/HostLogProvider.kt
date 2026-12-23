package com.avi12.intellijsvelte.vcs.log

import com.avi12.intellijsvelte.extensions.HostExtension
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.language.providers.ProviderChanges
import com.avi12.intellijsvelte.vcs.HostVcs
import com.avi12.intellijsvelte.vcs.requests.VcsRequests
import com.avi12.intellijsvelte.vcs.requests.VcsTimeout
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.Disposable
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.vcs.VcsKey
import com.intellij.openapi.vcs.changes.Change
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.util.Consumer
import com.intellij.vcs.log.Hash
import com.intellij.vcs.log.TimedVcsCommit
import com.intellij.vcs.log.VcsCommitMetadata
import com.intellij.vcs.log.VcsFullCommitDetails
import com.intellij.vcs.log.VcsLogProperties
import com.intellij.vcs.log.VcsLogProvider
import com.intellij.vcs.log.VcsLogRefManager
import com.intellij.vcs.log.VcsLogRefresher
import com.intellij.vcs.log.VcsRef
import com.intellij.vcs.log.VcsUser
import java.util.concurrent.ConcurrentHashMap

/** The Log tab of a version control of the app; the build writes a subclass per `.vcs` entrypoint with a `log`. */
open class HostLogProvider(
  private val project: Project,
  provider: String,
  private val title: String
) : VcsLogProvider,
  HostExtension {
  private val requests = VcsRequests(project, provider)
  private val objects = LogObjects(project)

  /** The commits last read of each root, by the hash the IDE asks for them by. */
  private val read = ConcurrentHashMap<VirtualFile, Map<String, LogCommit>>()

  override val supportedVcs: VcsKey get() = HostVcs.keyFor(title)

  override val referenceManager: VcsLogRefManager get() = HostRefManager

  override fun readFirstBlock(
    root: VirtualFile,
    requirements: VcsLogProvider.Requirements
  ): VcsLogProvider.DetailedLogData {
    val first = load(root).values.take(requirements.commitCount)
    val metadata = first.map { objects.metadataOf(root, it) }
    val labels = objects.refsOf(root, first)
    return object : VcsLogProvider.DetailedLogData {
      override val commits: List<VcsCommitMetadata> = metadata

      override val refs: Set<VcsRef> = labels
    }
  }

  override fun readAllHashes(
    root: VirtualFile,
    commitConsumer: Consumer<in TimedVcsCommit>
  ): VcsLogProvider.LogData {
    val commits = load(root).values
    commits.forEach {
      commitConsumer.consume(objects.timedCommitOf(it))
    }
    val labels = objects.refsOf(root, commits)
    val authors = commits.map(objects::authorOf).toSet()
    return object : VcsLogProvider.LogData {
      override val refs: Set<VcsRef> = labels

      override val users: Set<VcsUser> = authors
    }
  }

  override fun readMetadata(
    root: VirtualFile,
    hashes: List<String>,
    consumer: Consumer<in VcsCommitMetadata>
  ) {
    commitsOf(hashes, read[root]) { load(root) }.forEach { consumer.consume(objects.metadataOf(root, it)) }
  }

  override fun readFullDetails(
    root: VirtualFile,
    hashes: List<String>,
    commitConsumer: Consumer<in VcsFullCommitDetails>
  ) {
    for (commit in commitsOf(hashes, read[root]) { load(root) }) {
      val metadata = objects.metadataOf(root, commit)
      val answer =
        requests.ask(
          MessageType.VCS_LOG_CHANGES,
          VcsTimeout.READ,
          Field.ROOT to root.path.toJson(),
          Field.ID to commit.id.toJson()
        )
      val files = logChangesOf(commit, answer)
      commitConsumer.consume(
        object : VcsFullCommitDetails, VcsCommitMetadata by metadata {
          override fun getChanges(): Collection<Change> = files

          override fun getChanges(parent: Int): Collection<Change> = files
        }
      )
    }
  }

  override fun getCurrentUser(root: VirtualFile): VcsUser? = null

  override fun getContainingBranches(
    root: VirtualFile,
    commitHash: Hash
  ): Collection<String> = emptyList()

  override fun <T> getPropertyValue(property: VcsLogProperties.VcsLogProperty<T>): T? = null

  override fun getCurrentBranch(root: VirtualFile): String? =
    read[root]
      ?.values
      ?.flatMap { it.refs }
      ?.firstOrNull { it.kind == RefName.HEAD }
      ?.name

  override fun subscribeToRootRefreshEvents(
    roots: Collection<VirtualFile>,
    refresher: VcsLogRefresher
  ): Disposable {
    val subscription = Disposer.newDisposable("intellij-svelte log $title")
    project.service<ProviderChanges>().listen(subscription) { roots.forEach(refresher::refresh) }
    return subscription
  }

  private fun load(root: VirtualFile): Map<String, LogCommit> {
    val answer = requests.ask(MessageType.VCS_LOG, VcsTimeout.READ, Field.ROOT to root.path.toJson())
    val commits = LogCommit.parseAll(answer).associateByTo(LinkedHashMap()) { objects.hashOf(it.id).asString() }
    read[root] = commits
    return commits
  }
}

/** The commits of [hashes] among those last read, reading again when one of them is not there. */
private fun commitsOf(
  hashes: List<String>,
  read: Map<String, LogCommit>?,
  load: () -> Map<String, LogCommit>
): List<LogCommit> {
  val known = read?.takeIf { commits -> hashes.all { it in commits } } ?: load()
  return hashes.mapNotNull { known[it] }
}
