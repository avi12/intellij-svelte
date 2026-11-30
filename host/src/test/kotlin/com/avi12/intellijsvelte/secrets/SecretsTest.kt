package com.avi12.intellijsvelte.secrets

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class SecretsTest {
  @Test
  fun `a secret is named after the plugin and its key`() {
    val name = secretServiceName("com.example.todo", "apiToken")
    assertTrue(name.contains("intellij-svelte com.example.todo"), name)
    assertTrue(name.contains("apiToken"), name)
    assertEquals(name, secretServiceName("com.example.todo", "apiToken"))
  }

  @Test
  fun `two plugins, or two keys, never share a name`() {
    val name = secretServiceName("com.example.todo", "apiToken")
    assertNotEquals(name, secretServiceName("com.example.other", "apiToken"))
    assertNotEquals(name, secretServiceName("com.example.todo", "password"))
  }
}
