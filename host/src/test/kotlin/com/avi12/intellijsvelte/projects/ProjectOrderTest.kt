package com.avi12.intellijsvelte.projects

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class ProjectOrderTest {
  @Test
  fun `a project the call names wins over every other`() {
    val order = orderOf(open = listOf("web", "api", "docs"), lastWorkedIn = "api")
    assertEquals("web", order.choose(sequenceOf("web"), sequenceOf(listOf("docs"))))
  }

  @Test
  fun `the owner of what the call is about wins over the project last worked in`() {
    val order = orderOf(open = listOf("web", "api"), lastWorkedIn = "api")
    assertEquals("web", order.choose(emptySequence(), sequenceOf(emptyList(), listOf("web"))))
  }

  @Test
  fun `a file several projects hold belongs to the one last worked in, and to none when that one does not hold it`() {
    val owners = sequenceOf(listOf("web", "api"))
    val open = listOf("web", "api", "docs")
    assertEquals("api", orderOf(open, lastWorkedIn = "api").choose(emptySequence(), owners))
    assertNull(orderOf(open, lastWorkedIn = "docs").choose(emptySequence(), owners))
    assertNull(orderOf(open, lastWorkedIn = null).choose(emptySequence(), owners))
  }

  @Test
  fun `what else the call is about tells the projects that hold one file apart`() {
    val order = orderOf(open = listOf("web", "api", "docs"), lastWorkedIn = "docs")
    assertEquals("api", order.choose(emptySequence(), sequenceOf(listOf("web", "api"), listOf("api"))))
    assertNull(order.choose(emptySequence(), sequenceOf(listOf("web", "api"), emptyList())))
  }

  @Test
  fun `a call that says nothing is about the project last worked in`() {
    val order = orderOf(open = listOf("web", "api"), lastWorkedIn = "api")
    assertEquals("api", order.choose(emptySequence(), sequenceOf(emptyList())))
  }

  @Test
  fun `the only open project answers, but one of several is never guessed`() {
    assertEquals("web", orderOf(open = listOf("web")).choose(emptySequence(), emptySequence()))
    assertNull(orderOf(open = listOf("web", "api")).choose(emptySequence(), emptySequence()))
    assertNull(orderOf(open = emptyList()).choose(emptySequence(), emptySequence()))
  }

  @Test
  fun `a disposed project is skipped at every step`() {
    val open = listOf("web", "closed")
    val order = orderOf(open, lastWorkedIn = "closed", disposed = setOf("closed"))
    assertEquals("api", order.choose(sequenceOf("closed", "api"), emptySequence()))
    assertEquals("api", order.choose(sequenceOf("closed"), sequenceOf(listOf("closed"), listOf("closed", "api"))))
    assertEquals("web", order.choose(emptySequence(), emptySequence()))
  }

  @Test
  fun `a later step is not asked once an earlier one answered`() {
    val order =
      ProjectOrder<String>(
        isUsable = { true },
        findLastWorkedIn = { error("asked for the project last worked in") },
        findOpen = { error("asked for the open projects") }
      )
    val owners = generateSequence<List<String>> { error("asked for the owners") }
    assertEquals("web", order.choose(sequenceOf("web"), owners))
    assertEquals("api", order.choose(emptySequence(), sequenceOf(listOf("api"))))
  }

  private fun orderOf(
    open: List<String>,
    lastWorkedIn: String? = null,
    disposed: Set<String> = emptySet()
  ) = ProjectOrder(isUsable = { it !in disposed }, findLastWorkedIn = { lastWorkedIn }, findOpen = { open })
}
