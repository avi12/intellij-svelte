package com.avi12.intellijsvelte.dev.contributions

/** One rule of an extension's `order`, in the forms the platform's public API can state. */
internal sealed interface OrderRule {
  data object First : OrderRule

  data object Last : OrderRule

  data class Before(
    val id: String
  ) : OrderRule

  data class After(
    val id: String
  ) : OrderRule
}

internal val ORDER_SPACE = Regex("""\s+""")

/** The first rule of an `order` attribute (`first`, `last`, `before <id>`, `after <id>`); null for any other text. */
internal fun orderRuleOf(order: String): OrderRule? {
  val words = order.substringBefore(',').trim().split(ORDER_SPACE, limit = 2)
  val keyword = words.first().lowercase()
  val id = words.getOrNull(1)?.trim()?.takeIf { it.isNotEmpty() }
  return when (keyword) {
    "first" -> OrderRule.First
    "last" -> OrderRule.Last
    "before" -> id?.let(OrderRule::Before)
    "after" -> id?.let(OrderRule::After)
    else -> null
  }
}
