package com.avi12.intellijsvelte.language.grammar

// The parser: ordered choice with backtracking, each rule remembered at each place so a parse stays linear. It
// works on the tokens alone and answers a tree, which the PSI builder then replays.

internal data class Match(
  val end: Int,
  val nodes: List<ParseNode>
)

/** What a repeat has read: its items, and between them the runs of tokens it skipped, each one error. */
internal class RepeatedItems(
  var end: Int
) {
  var count = 0
    private set
  private val nodes = ArrayList<ParseNode>()
  private val skipped = ArrayList<ParseNode>()

  fun add(match: Match) {
    report()
    nodes += match.nodes
    end = match.end
    count += 1
  }

  fun skip() {
    skipped += ParseNode.Leaf
    end += 1
  }

  fun finish(): Match {
    report()
    return Match(end, nodes)
  }

  private fun report() {
    if (skipped.isNotEmpty()) {
      nodes += ParseNode.Error("Unexpected text", skipped.toList())
      skipped.clear()
    }
  }
}
