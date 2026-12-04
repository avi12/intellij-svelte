package com.avi12.intellijsvelte.web.bookmarks

private const val CLOSED_LIMIT = 25

internal data class ClosedFile(
  val id: String,
  val path: String,
  val closedAt: Long
)

/** The files closed lately, the latest first, each path once; chrome.sessions keeps 25. */
internal class ClosedFiles {
  private val files = ArrayDeque<ClosedFile>()
  private var nextId = 1

  @Synchronized
  fun add(
    path: String,
    closedAt: Long
  ) {
    files.removeAll { it.path == path }
    files.addFirst(ClosedFile((nextId++).toString(), path, closedAt))
    val isOverLimit = files.size > CLOSED_LIMIT
    if (isOverLimit) {
      files.removeLast()
    }
  }

  @Synchronized
  fun list(): List<ClosedFile> = files.toList()

  /** Takes out the file of `id`, or the latest one when `id` is null. */
  @Synchronized
  fun take(id: String?): ClosedFile? {
    val taken = files.firstOrNull { id == null || it.id == id }
    taken?.let(files::remove)
    return taken
  }
}
