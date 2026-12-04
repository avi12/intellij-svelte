package com.avi12.intellijsvelte.language.grammar

// The parser: ordered choice with backtracking, each rule remembered at each place so a parse stays linear. It
// works on the tokens alone and answers a tree, which the PSI builder then replays.

private data class Match(
  val end: Int,
  val nodes: List<ParseNode>
)

/** Rules nested deeper than this are not entered, so text such as thousands of `(` cannot overflow the stack. */
private const val MOST_DEPTH = 600

/**
 * Parses [tokens] (indexes of the tables, spacing and comments left out) into the file's children. Every token ends
 * up in exactly one leaf, however broken the text is. [checkCanceled] is called as the parse goes.
 */
internal fun parseTokens(
  tables: GrammarTables,
  tokens: IntArray,
  checkCanceled: () -> Unit = {}
): List<ParseNode> = TreeParser(tables, tokens, checkCanceled).file()

/** Whether the token at [position] is there and one of [wanted]. */
private fun IntArray.isAnyOf(
  position: Int,
  wanted: Set<Int>
): Boolean {
  val token = getOrNull(position) ?: return false
  return token in wanted
}

private class TreeParser(
  private val tables: GrammarTables,
  private val tokens: IntArray,
  private val checkCanceled: () -> Unit
) {
  private val remembered = HashMap<Long, Match?>()
  private var depth = 0

  fun file(): List<ParseNode> {
    val start = tables.rules.first()
    val match = match(start.body, 0, true)
    val end = match?.end ?: 0
    val parsed = match?.nodes.orEmpty()
    val isWholeFile = end == tokens.size
    if (isWholeFile) {
      val isMissing = match == null
      if (!isMissing) {
        return parsed
      }
      return listOf(ParseNode.Error("Expected ${describeExpected(tables, start.body)}", emptyList()))
    }
    val rest = List<ParseNode>(tokens.size - end) { ParseNode.Leaf }
    var expectation = "Unexpected text"
    val isUnmatched = match == null
    if (isUnmatched) {
      expectation = "Expected ${describeExpected(tables, start.body)}"
    }
    return parsed + ParseNode.Error(expectation, rest)
  }

  private fun match(
    expression: Expression,
    position: Int,
    isCommitted: Boolean
  ): Match? =
    when (expression) {
      is Expression.Token -> token(expression.token, position)
      is Expression.Rule -> rule(expression.rule, position)
      is Expression.Sequence -> sequence(expression, position, isCommitted)
      is Expression.Choice -> expression.members.firstNotNullOfOrNull { match(it, position, isCommitted) }
      is Expression.Repeat -> repeat(expression, position, isCommitted)
      is Expression.Optional -> match(expression.content, position, isCommitted) ?: Match(position, emptyList())
      is Expression.Operators -> null
    }

  private fun token(
    wanted: Int,
    position: Int
  ): Match? {
    val isThere = position < tokens.size && tokens[position] == wanted
    if (!isThere) {
      return null
    }
    return Match(position + 1, listOf(ParseNode.Leaf))
  }

  private fun rule(
    index: Int,
    position: Int
  ): Match? {
    val key = index.toLong().shl(Int.SIZE_BITS) or position.toLong()
    if (key in remembered) {
      return remembered[key]
    }
    val isTooDeep = depth >= MOST_DEPTH
    if (isTooDeep) {
      return null
    }
    checkCanceled()
    depth += 1
    val match = enter(index, position)
    depth -= 1
    remembered[key] = match
    return match
  }

  private fun enter(
    index: Int,
    position: Int
  ): Match? {
    val rule = tables.rules[index]
    val body = rule.body
    if (body is Expression.Operators) {
      return operators(index, body, 0, position)
    }
    val match = match(body, position, false) ?: return null
    if (!rule.isNode) {
      return match
    }
    return Match(match.end, listOf(ParseNode.Branch(index, match.nodes)))
  }

  private fun operators(
    rule: Int,
    expression: Expression.Operators,
    level: Int,
    position: Int
  ): Match? {
    val operators = expression.levels.getOrNull(level) ?: return match(expression.operand, position, false)
    var left = operators(rule, expression, level + 1, position) ?: return null
    var rightLevel = level
    if (!operators.isRightAssociative) {
      rightLevel = level + 1
    }
    while (tokens.isAnyOf(left.end, operators.tokens)) {
      val right = deeper { operators(rule, expression, rightLevel, left.end + 1) } ?: break
      val children = left.nodes + ParseNode.Leaf + right.nodes
      left = Match(right.end, listOf(ParseNode.Branch(rule, children)))
    }
    return left
  }

  private fun deeper(parse: () -> Match?): Match? {
    val isTooDeep = depth >= MOST_DEPTH
    if (isTooDeep) {
      return null
    }
    depth += 1
    val match = parse()
    depth -= 1
    return match
  }

  private fun sequence(
    expression: Expression.Sequence,
    position: Int,
    isCommitted: Boolean
  ): Match? {
    val nodes = ArrayList<ParseNode>()
    var end = position
    var index = 0
    while (index in expression.members.indices) {
      val isPastCut = expression.commit != null && index >= expression.commit
      val match = match(expression.members[index], end, isCommitted || isPastCut)
      val isThere = match != null
      if (isThere) {
        nodes += match.nodes
        end = match.end
        index += 1
        continue
      }
      if (!isPastCut) {
        return null
      }
      nodes += ParseNode.Error("Expected ${describeExpected(tables, expression.members[index])}", emptyList())
      // What is missing is reported once; the sequence goes on from the first later member that is there
      index = resumeAt(expression.members, index + 1, end)
    }
    return Match(end, nodes)
  }

  private fun resumeAt(
    members: List<Expression>,
    from: Int,
    position: Int
  ): Int {
    val found =
      (from until members.size).firstOrNull { index ->
        val match = match(members[index], position, false)
        match != null && match.end > position
      }
    return found ?: members.size
  }

  private fun repeat(
    expression: Expression.Repeat,
    position: Int,
    isCommitted: Boolean
  ): Match? {
    val items = RepeatedItems(position)
    var isGoing = position in tokens.indices
    while (isGoing) {
      val match = match(expression.content, items.end, isCommitted)?.takeIf { it.end > items.end }
      val isRecovering = isCommitted && expression.follow?.contains(tokens[items.end]) == false
      val isItem = match != null
      if (isItem) {
        items.add(match)
      } else if (isRecovering) {
        items.skip()
      }
      isGoing = (isItem || isRecovering) && items.end in tokens.indices
    }
    return items.finish().takeIf { items.count >= expression.minimum }
  }
}

/** What a repeat has read: its items, and between them the runs of tokens it skipped, each one error. */
private class RepeatedItems(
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
