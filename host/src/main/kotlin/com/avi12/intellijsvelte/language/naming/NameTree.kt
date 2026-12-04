package com.avi12.intellijsvelte.language.naming

import com.avi12.intellijsvelte.language.grammar.NamingRules

/** A parsed tree, as much of it as names need: the PSI in the IDE, anything in a test. */
internal interface NameTree<N : Any> {
  /** Null for the file. */
  fun parentOf(node: N): N?

  fun childrenOf(node: N): List<N>

  fun ruleOf(node: N): String?

  /** The name a declaring node declares; null for any other node. */
  fun nameOf(node: N): String?

  fun startOf(node: N): Int
}

private fun <N : Any> NameTree<N>.isScope(
  naming: NamingRules,
  node: N
): Boolean = parentOf(node) == null || ruleOf(node) in naming.scopes

/** The declarations seen throughout [scope]: those inside it that no inner scope holds, in the order written. */
internal fun <N : Any> NameTree<N>.declarationsIn(
  naming: NamingRules,
  scope: N
): List<N> {
  val found = ArrayList<N>()
  // Without recursion: a long chain of operators makes the tree very deep
  val open = ArrayDeque(childrenOf(scope))
  while (open.isNotEmpty()) {
    val node = open.removeFirst()
    val isDeclaration = nameOf(node) != null
    if (isDeclaration) {
      found += node
    }
    if (ruleOf(node) !in naming.scopes) {
      childrenOf(node).asReversed().forEach(open::addFirst)
    }
  }
  return found
}

/** The declarations [from] can see, the innermost scope's first. */
internal fun <N : Any> NameTree<N>.visibleFrom(
  naming: NamingRules,
  from: N
): Sequence<N> =
  generateSequence(parentOf(from), ::parentOf)
    .filter { isScope(naming, it) }
    .flatMap { scope ->
      // The last one written before the use wins, else the first one after it
      val (before, after) = declarationsIn(naming, scope).partition { startOf(it) <= startOf(from) }
      before.asReversed() + after
    }

/** The declarations of [root] that other files see. */
internal fun <N : Any> NameTree<N>.exportedBy(
  naming: NamingRules,
  root: N
): List<N> = declarationsIn(naming, root).filter { ruleOf(it) in naming.exports }
