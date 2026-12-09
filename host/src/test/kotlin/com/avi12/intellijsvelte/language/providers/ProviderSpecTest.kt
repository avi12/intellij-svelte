package com.avi12.intellijsvelte.language.providers

import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class ProviderSpecTest {
  @Test
  fun `reads each provider with its patterns and keeps what else its kind wrote`() {
    val json =
      """[{"provider":"todo","filePatterns":["*.md","*.{ts,js}"],"timeoutMs":200},
        {"provider":"other","filePatterns":[]}]"""
    val specs = ProviderSpec.parseAll(json)
    assertEquals(listOf("todo", "other"), specs.map { it.provider })
    assertEquals(listOf(true, true, false), listOf("a.md", "b.JS", "c.css").map(specs[0]::covers))
    assertEquals(false, specs[1].covers("a.md"))
    assertEquals(200, specs[0].settings.member("timeoutMs").intOrNull())
  }

  @Test
  fun `a missing or malformed property is no providers`() {
    assertEquals(0, ProviderSpec.parseAll(null).size)
    assertEquals(0, ProviderSpec.parseAll("not json").size)
    assertEquals(0, ProviderSpec.parseAll("""[{"filePatterns":["*.md"]}]""").size)
  }
}
