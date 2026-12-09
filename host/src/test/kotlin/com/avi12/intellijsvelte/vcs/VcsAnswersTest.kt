package com.avi12.intellijsvelte.vcs

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.vcs.requests.FileChangeStatus
import com.avi12.intellijsvelte.vcs.requests.fileChangesOf
import com.avi12.intellijsvelte.vcs.requests.historyOf
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

private const val CHANGES =
  """{"changes":[{"path":"/r/a","status":"added","previousPath":null},""" +
    """{"path":"/r/c","status":"moved","previousPath":"/r/b"},{"path":"/r/d","status":"deleted"},""" +
    """{"path":"/r/e","status":"unknown"}],"problem":null}"""

private const val HISTORY =
  """{"revisions":[{"revision":"2","author":"Dana","time":1700000000000,"message":"m","content":null}]}"""

class VcsAnswersTest {
  @Test
  fun `changes are read with where each file was and is`() {
    val changes = fileChangesOf(JsonReader(CHANGES).readDocument())
    assertEquals(listOf("/r/a", "/r/c", "/r/d"), changes.map { it.path })
    assertEquals(listOf(null, "/r/b", "/r/d"), changes.map { it.beforePath })
    assertEquals(listOf("/r/a", "/r/c", null), changes.map { it.afterPath })
  }

  @Test
  fun `a commit's change is classified by its two paths`() {
    assertEquals(FileChangeStatus.ADDED, FileChangeStatus.between(null, "/a"))
    assertEquals(FileChangeStatus.DELETED, FileChangeStatus.between("/a", null))
    assertEquals(FileChangeStatus.MOVED, FileChangeStatus.between("/a", "/b"))
    assertEquals(FileChangeStatus.MODIFIED, FileChangeStatus.between("/a", "/a"))
  }

  @Test
  fun `a history is read, content left out when the app gave none`() {
    val entry = historyOf(JsonReader(HISTORY).readDocument()).single()
    assertEquals("2", entry.revision)
    assertEquals(1_700_000_000_000, entry.time)
    assertNull(entry.content)
  }
}
