package com.avi12.intellijsvelte.postfix

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class PostfixTest {
  private fun expressionOf(line: String): String? = expressionStart(line, line.length)?.let(line::substring)

  private fun read(json: String) = JsonReader(json).readDocument()

  @Test
  fun `the expression is the names, calls and quoted text before the caret`() {
    assertEquals("user.name", expressionOf("log user.name"))
    assertEquals("a.b(c, \"d )\")[0]", expressionOf("x = a.b(c, \"d )\")[0]"))
    assertEquals("value", expressionOf("print(value"))
    assertEquals("'two words'", expressionOf("say 'two words'"))
  }

  @Test
  fun `nothing, an unmatched bracket, an open quote or a leading dot is no expression`() {
    assertNull(expressionOf("a "))
    assertNull(expressionOf("a)"))
    assertNull(expressionOf("say words'"))
    assertNull(expressionOf(".b"))
    assertNull(expressionOf("a\n"))
  }

  @Test
  fun `reads the templates and languages the build listed`() {
    val settings =
      read("""{"languages":["TEXT"],"templates":[{"key":"tag","example":"<expr>"},{"key":"","example":"x"}]}""")
    assertEquals(listOf(PostfixDeclaration("tag", "<expr>", null)), PostfixDeclaration.parseAll(settings))
    assertEquals(setOf("TEXT"), PostfixDeclaration.languagesOf(settings))
  }

  @Test
  fun `an expansion's caret is its end unless it says, and never outside it`() {
    assertEquals(PostfixExpansion("ab", 2), PostfixExpansion.parse(read("""{"text":"ab"}""")))
    assertEquals(PostfixExpansion("ab", 2), PostfixExpansion.parse(read("""{"text":"ab","caret":9}""")))
    assertEquals(PostfixExpansion("a\nb", 1), PostfixExpansion.parse(read("""{"text":"a\r\nb","caret":1}""")))
    assertNull(PostfixExpansion.parse(read("null")))
  }
}
