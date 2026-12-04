package com.avi12.intellijsvelte.language.grammar

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test

/** The tables of `examples/language-grammar`, which its `grammar.test.ts` holds to what the toolchain writes. */
private val CALC: GrammarTables by lazy {
  val resource = TreeParserTest::class.java.getResource("/grammars/calc.json")
  readGrammarTables(requireNotNull(resource).readText())
}

private data class Lexed(
  val text: String,
  val token: Int
)

private fun lex(text: String): List<Lexed> {
  val found = ArrayList<Lexed>()
  var offset = 0
  while (offset in text.indices) {
    val scanned = scanToken(CALC.lexer, text, offset, text.length)
    found += Lexed(text.substring(offset, scanned.end), scanned.token)
    offset = scanned.end
  }
  return found
}

private fun significant(text: String): List<Lexed> =
  lex(text).filter { it.token == NO_TOKEN || CALC.tokens[it.token].kind == TokenKind.TOKEN }

/** The tree as text: a node is its rule and children in parentheses, an error is `!` with what it skipped. */
private fun tree(text: String): String {
  val tokens = significant(text)
  val nodes = parseTokens(CALC, tokens.map { it.token }.toIntArray())
  val leaves = tokens.iterator()

  fun render(node: ParseNode): String =
    when (node) {
      ParseNode.Leaf -> {
        leaves.next().text
      }

      is ParseNode.Branch -> {
        "(${CALC.rules[node.rule].name} ${node.children.joinToString(" ", transform = ::render)})"
      }

      is ParseNode.Error -> {
        "(!${node.children.joinToString("") { " ${render(it)}" }})"
      }
    }

  val rendered = nodes.joinToString(" ", transform = ::render)
  assertEquals(false, leaves.hasNext(), "every token is in the tree: $rendered")
  return rendered
}

class TreeParserTest {
  @Test
  fun `the longest token wins and a literal wins a tie`() {
    val names = significant("let lettuce = 1.5;").map { CALC.tokens[it.token].name }
    assertEquals(listOf("let", "name", "=", "number", ";"), names)
  }

  @Test
  fun `every character is lexed, unknown ones one by one`() {
    val lexed = lex("a @@ # note\n\"s\"")
    assertEquals("a @@ # note\n\"s\"", lexed.joinToString("") { it.text })
    assertEquals(listOf("@", "@"), lexed.filter { it.token == NO_TOKEN }.map { it.text })
  }

  @Test
  fun `operators nest by precedence and associativity`() {
    assertEquals(
      "(let let x = (binary 1 + (binary 2 * (binary 3 ^ (binary 4 ^ 5)))) ;)",
      tree("let x = 1 + 2 * 3 ^ 4 ^ 5;")
    )
    assertEquals("(let let x = (binary (binary 1 - 2) - 3) ;)", tree("let x = 1 - 2 - 3;"))
  }

  @Test
  fun `an ordered choice backtracks until a rule commits`() {
    assertEquals("(expressionStatement (call f ( (arguments (variable a) , (variable b)) )) ;)", tree("f(a, b);"))
    assertEquals("(expressionStatement (variable f) ;)", tree("f;"))
  }

  @Test
  fun `a missing part is reported and the rest still parses`() {
    assertEquals("(let let x = (!) ;) (let let y = 2 ;)", tree("let x = ; let y = 2;"))
    assertEquals("(let let x = 1 (!)) (let let y = 2 ;)", tree("let x = 1 let y = 2;"))
  }

  @Test
  fun `text that starts no rule is skipped inside a block and after it parsing goes on`() {
    assertEquals(
      "(function fn f ( ) (block { (! = =) (let let a = 1 ;) })) (let let b = 2 ;)",
      tree("fn f() { = = let a = 1; } let b = 2;")
    )
  }

  @Test
  fun `broken and endless text never loses a token`() {
    tree("fn ( ) { let = ; ) } } ((( \"open")
    tree("(".repeat(5000))

    // A chain of operators is a tree as deep as it is long, which the parser builds without recursion
    val chain = significant("1+".repeat(20_000) + "1;").map { it.token }
    val parsed = parseTokens(CALC, chain.toIntArray())
    assertEquals(1, parsed.size)
  }

  @Test
  fun `tables of another format are refused`() {
    assertThrows(IllegalArgumentException::class.java) { readGrammarTables("""{ "version": 99 }""") }
  }
}
