package com.avi12.intellijsvelte.run.anything

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class RunAnythingCommandTest {
  private val deploy = RunAnythingPrefix("deployer", "deploy")

  @Test
  fun `text is the provider's only when it starts with the whole prefix as a word`() {
    assertEquals("staging now", deploy.restOf("deploy  staging now"))
    assertEquals("", deploy.restOf("deploy"))
    assertNull(deploy.restOf("deployment"))
    assertNull(deploy.restOf("npm run"))
  }

  @Test
  fun `the bare prefix is offered while it is being typed`() {
    assertTrue(deploy.isBeingTyped("dep"))
    assertFalse(deploy.isBeingTyped("deploy"))
    assertFalse(deploy.isBeingTyped(""))
    assertFalse(deploy.isBeingTyped("npm"))
  }

  @Test
  fun `suggestions keep their description, and one with no command is dropped`() {
    val text = """[{"command":"staging","description":"EU"},{"command":" "},{"description":"x"}]"""
    val answer = JsonReader(text).readDocument()
    val commands = RunAnythingCommand.parseAll(answer, deploy)
    assertEquals(listOf(RunAnythingCommand("deployer", "deploy", "staging", "EU")), commands)
    assertEquals("deploy staging", commands.single().line)
    assertEquals("deploy", RunAnythingCommand("deployer", "deploy", "").line)
  }
}
