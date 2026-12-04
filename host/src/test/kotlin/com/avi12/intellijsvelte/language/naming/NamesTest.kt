package com.avi12.intellijsvelte.language.naming

import com.avi12.intellijsvelte.language.grammar.GrammarTables
import com.avi12.intellijsvelte.language.grammar.readGrammarTables
import com.avi12.intellijsvelte.language.grammar.spacesBetween
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

private val TABLES: GrammarTables by lazy {
  val resource = NamesTest::class.java.getResource("/grammars/calc.json")
  readGrammarTables(requireNotNull(resource).readText())
}

private fun literal(text: String): Int = TABLES.tokens.indexOfFirst { it.isLiteral && it.name == text }

class NamesTest {
  @Test
  fun aRenameTakesANameAndNeitherAKeywordNorANumber() {
    assertTrue(isIdentifier(TABLES, "width"))
    assertFalse(isIdentifier(TABLES, "let"))
    assertFalse(isIdentifier(TABLES, "12"))
    assertFalse(isIdentifier(TABLES, "two words"))
    assertFalse(isIdentifier(TABLES, ""))
    assertTrue(isKeyword(TABLES, "let"))
  }

  @Test
  fun theFormatterSpacesWhatTheGrammarListsAndLeavesTheRest() {
    val format = requireNotNull(TABLES.editing.format)
    assertEquals(1, spacesBetween(format, literal("let"), literal("(")))
    assertEquals(1, spacesBetween(format, literal(")"), literal("{")))
    assertEquals(0, spacesBetween(format, literal(","), literal(")")))
    assertNull(spacesBetween(format, literal(")"), literal("(")))
  }
}
