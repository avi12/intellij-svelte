package com.avi12.intellijsvelte.uri

import com.avi12.intellijsvelte.json.JsonWriter
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class UriLinkTest {
  @Test
  fun `a link is put back together with its path, query and fragment`() {
    val link = UriLink("WebStorm", "com.example.notes", "open/", mapOf("id" to "7", "title" to "a b&c"), "top")
    assertEquals("jetbrains://webstorm/com.example.notes/open?id=7&title=a%20b%26c#top", link.url)
  }

  @Test
  fun `a link with nothing after the command is the command alone`() {
    assertEquals("jetbrains://idea/com.example.notes", UriLink("idea", "com.example.notes", null, emptyMap(), "").url)
  }

  @Test
  fun `the request carries the whole link`() {
    assertEquals(
      """{"url":"jetbrains://idea/x/y"}""",
      JsonWriter.write(UriLink("idea", "x", "y", emptyMap(), null).toRequest())
    )
  }
}
