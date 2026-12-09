package com.avi12.intellijsvelte.vcs.log

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class LogAnswersTest {
  @Test
  fun `a hash stays as it is and another id becomes hexadecimal`() {
    assertEquals("1a2B", hashTextOf("1a2B"))
    assertEquals("722d31", hashTextOf("r-1"))
  }

  @Test
  fun `commits are read with their subject and known refs`() {
    val answer =
      """{"commits":[{"id":"a1","parents":["a0"],"author":"Ann","message":"Add\nbody",""" +
        """"refs":[{"name":"main","type":"branch"},{"name":"x","type":"other"}]}]}"""
    val commit = LogCommit.parseAll(JsonReader(answer).readDocument()).single()
    assertEquals("Add", commit.subject)
    assertEquals(listOf("a0"), commit.parents)
    assertEquals(listOf(LogRef("main", RefName.BRANCH)), commit.refs)
  }
}
