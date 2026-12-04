package com.avi12.intellijsvelte.language.naming

import com.avi12.intellijsvelte.language.grammar.NamingRules
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

private class Node(
  val rule: String?,
  val name: String? = null,
  val at: Int = 0,
  val children: List<Node> = emptyList()
) {
  var parent: Node? = null

  init {
    children.forEach { it.parent = this }
  }
}

private object Tree : NameTree<Node> {
  override fun parentOf(node: Node): Node? = node.parent

  override fun childrenOf(node: Node): List<Node> = node.children

  override fun ruleOf(node: Node): String? = node.rule

  override fun nameOf(node: Node): String? = node.name

  override fun startOf(node: Node): Int = node.at
}

private val NAMING = NamingRules(scopes = setOf("block"), exports = setOf("function"))

class NamingTest {
  private val use = Node("variable", at = 30)
  private val inner = Node("let", "x", 20)
  private val outer = Node("let", "x", 0)
  private val later = Node("function", "area", 50)
  private val file = Node(null, children = listOf(outer, Node("block", children = listOf(inner, use)), later))

  @Test
  fun theInnermostScopeWinsAndLaterDeclarationsAreSeenToo() {
    assertEquals(listOf(inner, outer, later), Tree.visibleFrom(NAMING, use).toList())
  }

  @Test
  fun anInnerScopeKeepsItsNamesToItself() {
    assertEquals(listOf(outer, later), Tree.declarationsIn(NAMING, file))
    assertEquals(listOf(later), Tree.exportedBy(NAMING, file))
  }
}
