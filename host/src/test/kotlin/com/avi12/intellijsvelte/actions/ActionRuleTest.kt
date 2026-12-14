package com.avi12.intellijsvelte.actions

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class ActionRuleTest {
  private val rules =
    ActionRule.parseAll(
      """[{"id":"p.convert","hasEditor":true,"filePatterns":["*.svelte"]},
        {"id":"p.many","hasSelectedFiles":true,"hasSelection":false}]"""
    )

  private fun facts(
    hasEditor: Boolean = false,
    hasSelection: Boolean = false,
    selectedFileCount: Int = 0,
    filePath: String? = null
  ) = ActionFacts(hasEditor, hasSelection, selectedFileCount, filePath)

  @Test
  fun `every part given must hold`() {
    val rule = rules.getValue("p.convert")
    assertEquals(true, rule.allows(facts(hasEditor = true, filePath = "/work/App.svelte")))
    assertEquals(false, rule.allows(facts(hasEditor = false, filePath = "/work/App.svelte")))
    assertEquals(false, rule.allows(facts(hasEditor = true, filePath = "/work/app.ts")))
    assertEquals(false, rule.allows(facts(hasEditor = true)))
  }

  @Test
  fun `a part left out is not checked`() {
    val rule = rules.getValue("p.many")
    assertEquals(true, rule.allows(facts(selectedFileCount = 2, hasEditor = true)))
    assertEquals(false, rule.allows(facts()))
    assertEquals(false, rule.allows(facts(selectedFileCount = 1, hasSelection = true)))
  }

  @Test
  fun `an action with no rule is not listed, and bad input is no rules`() {
    assertEquals(null, rules["p.other"])
    assertEquals(0, ActionRule.parseAll(null).size)
    assertEquals(0, ActionRule.parseAll("{").size)
  }
}
