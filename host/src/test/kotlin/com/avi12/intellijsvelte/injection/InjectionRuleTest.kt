package com.avi12.intellijsvelte.injection

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class InjectionRuleTest {
  private val rules =
    InjectionRule.parseAll(
      """[
        {"provider":"sql","filePatterns":["*.ts"],"pattern":"sql`(?<code>[^`]*)`","language":"SQL","prefix":"SELECT "},
        {"provider":"any","filePatterns":["*.ts"],"pattern":"`(?<code>[^`]*)`","language":"JSON"},
        {"provider":"broken","filePatterns":["*.ts"],"pattern":"(","language":"SQL"}
      ]"""
    )

  @Test
  fun `a rule that Java cannot read is left out`() {
    assertEquals(listOf("SQL", "JSON"), rules.map { it.language })
    assertEquals("SELECT ", rules.first().prefix)
  }

  @Test
  fun `the code group of every match is a span, the first of two overlapping ones`() {
    val spans = codeSpans(rules, "a = sql`x`; b = `{}`; c = sql``")
    assertEquals(listOf(8 to 9, 17 to 19), spans.map { it.start to it.end })
    assertEquals(listOf("SQL", "JSON"), spans.map { it.rule.language })
  }

  @Test
  fun `a rule covers the files its patterns name`() {
    assertEquals(listOf(true, false), listOf("a.ts", "a.md").map(rules.first()::covers))
  }
}
